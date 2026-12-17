<?php
/* Электронные согласия на обработку ПДн (Прил. 1 и 2 к бланку сведений о группе).
 *
 * Как устроено:
 *  - служащий в админке создаёт приглашение и получает личную ссылку soglasie.php?t=<ключ>;
 *  - человек заполняет форму, получает 6-значный код на почту и вводит его — это простая
 *    электронная подпись по соглашению сторон (ч. 2 ст. 6 63-ФЗ, ч. 4 ст. 9 152-ФЗ);
 *  - подписанная копия (HTML) и журнал лежат ВНЕ папки сайта (CONSENT_DIR), снаружи их не взять:
 *    nginx хостинга отдаёт статику мимо .htaccess, поэтому в public_html их класть нельзя;
 *  - телефон, привязанный к согласию, попадает на сайт только из согласия и только пока оно
 *    действует (consent_publish). Отзыв или истечение срока убирают номер сразу.
 *
 * Требует lib.php (config, atomic_write, GUARD, log_event, build_bundle).
 */
declare(strict_types=1);

define('CONSENT_DIR', dirname(SITE_DIR) . '/aa-consents');
const CONSENT_INVITE_DAYS = 14;      // сколько живёт ссылка-приглашение
const CONSENT_YEARS = 3;             // срок согласия (п. 6 Прил. 1, п. 4 Прил. 2)
const CONSENT_CODE_MIN = 10;         // сколько живёт код
const CONSENT_CODE_TRIES = 5;        // неверных вводов на один код
const CONSENT_CODE_SENDS = 5;        // писем с кодом на одно приглашение
const CONSENT_CODE_GAP = 60;         // секунд между письмами с кодом
const CONSENT_TZ = 'Asia/Vladivostok';

/* ---------- настройки (переопределяются в admin/private/config.php) ---------- */
function consent_cfg(): array {
    $c = config();
    return array_replace([
        // Оператор ПДн — региональный (Фонд «Единство» оператором не будет, ответ Фонда 15.12.2026).
        // Пока не выбран: пусто — в тексте заглушка, подписать согласие нельзя. Заполнить в config.php:
        // 'Полное наименование или ФИО, ИНН, ОГРН/ОГРНИП (если есть), адрес'
        'operator' => '',
        'pd_email' => 'aavladivostock@yandex.ru',   // адрес для обращений и отзыва
        'notify'   => 'aavladivostock@yandex.ru',   // куда слать копии подписанных и отозванных согласий ('' — никуда)
        'site'     => 'https://aa25.ru',
        'strict'   => false,                         // true — номер без согласия и без пометки «служебный» на сайт не выходит
    ], is_array($c['consent'] ?? null) ? $c['consent'] : []);
}
function mail_cfg(): array {
    $c = config();
    return array_replace([
        'mode' => 'mail',            // mail — функция mail() хостинга; smtp — через почтовый ящик; file — письма в aa-consents/outbox (проверка)
        'from' => 'noreply@aa25.ru',
        'from_name' => 'АА Приморья',
        'smtp_host' => '', 'smtp_port' => 465, 'smtp_secure' => 'ssl', 'smtp_user' => '', 'smtp_pass' => '',
    ], is_array($c['mail'] ?? null) ? $c['mail'] : []);
}

const CONSENT_OPERATOR_STUB = '[ОПЕРАТОР НЕ УКАЗАН: наименование, ИНН, ОГРН, адрес появятся после решения, кто оператор сайта]';
function consent_operator_set(): bool { return trim((string)consent_cfg()['operator']) !== ''; }

/* ---------- хранилище ---------- */
function consent_store_file(): string { return CONSENT_DIR . '/consents.php'; }
function consent_dir_ready(): void {
    foreach ([CONSENT_DIR, CONSENT_DIR . '/docs'] as $d) if (!is_dir($d) && !mkdir($d, 0700, true)) throw new RuntimeException('Не удалось создать папку согласий.');
}
/* Всё хранилище: ['secret' => …, 'items' => [id => запись]] */
function consent_read(): array {
    $f = consent_store_file();
    if (!is_file($f)) return ['secret' => '', 'items' => []];
    $d = json_decode(substr((string)file_get_contents($f), strlen(GUARD)), true);
    if (!is_array($d)) throw new RuntimeException('Файл согласий повреждён.');
    return $d + ['secret' => '', 'items' => []];
}
/* Изменение под блокировкой: $fn получает хранилище по ссылке и возвращает результат */
function consent_update(callable $fn) {
    consent_dir_ready();
    $lock = fopen(CONSENT_DIR . '/.lock', 'c');
    flock($lock, LOCK_EX);
    try {
        $store = consent_read();
        if ($store['secret'] === '') $store['secret'] = bin2hex(random_bytes(32));
        $out = $fn($store);
        atomic_write(consent_store_file(), GUARD . json_encode($store, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT));
        @chmod(consent_store_file(), 0600);
        return $out;
    } finally { flock($lock, LOCK_UN); fclose($lock); }
}
function consent_token(): string { return rtrim(strtr(base64_encode(random_bytes(24)), '+/', '-_'), '='); }
function consent_hash(string $token): string { return hash('sha256', $token); }
function consent_find(array $store, string $field, string $token): ?string {
    if (!preg_match('/^[A-Za-z0-9_-]{32}$/', $token)) return null;
    $h = consent_hash($token);
    foreach ($store['items'] as $id => $c) if (hash_equals((string)($c[$field] ?? ''), $h)) return $id;
    return null;
}

/* Текущее состояние с учётом сроков: invited, active, revoked, expired, cancelled, lapsed (ссылка истекла) */
function consent_state(array $c, ?int $now = null): string {
    $now ??= time();
    $st = $c['status'] ?? 'invited';
    if ($st === 'active' && strtotime((string)$c['expiresAt']) <= $now) return 'expired';
    if ($st === 'invited' && strtotime((string)$c['inviteExpires']) <= $now) return 'lapsed';
    return $st;
}
function consent_is_active(array $c): bool { return consent_state($c) === 'active'; }
const CONSENT_STATE_RU = ['invited' => 'ждёт подписи', 'active' => 'действует', 'revoked' => 'отозвано', 'expired' => 'истёк срок', 'cancelled' => 'приглашение отменено', 'lapsed' => 'ссылка истекла'];
const CONSENT_KIND_RU = ['p1' => 'Прил. 1 — на распространение (сайт)', 'p2' => 'Прил. 2 — без распространения (связь комитета)'];

/* ---------- телефоны ---------- */
function phone_norm(string $v): string {
    $d = preg_replace('/\D/', '', $v);
    if (strlen($d) === 11 && ($d[0] === '8' || $d[0] === '7')) $d = '7' . substr($d, 1);
    elseif (strlen($d) === 10 && $d[0] === '9') $d = '7' . $d;
    return preg_match('/^7\d{10}$/', $d) ? '+' . $d : '';
}
function phone_pretty(string $norm): string {
    $d = substr($norm, 2);
    return '+7 ' . substr($d, 0, 3) . ' ' . substr($d, 3, 3) . '-' . substr($d, 6, 2) . '-' . substr($d, 8, 2);
}
function vl_time(string $iso): string { return (new DateTime($iso))->setTimezone(new DateTimeZone(CONSENT_TZ))->format('d.m.Y H:i') . ' (Владивосток)'; }

/* ---------- что из согласия можно показать на сайте ---------- */
/* null — показывать нечего (нет согласия, не действует или телефон не разрешён) */
function consent_public_phone(array $items, string $id, string $where = 'site'): ?array {
    $c = $items[$id] ?? null;
    if (!$c || ($c['kind'] ?? '') !== 'p1' || !consent_is_active($c)) return null;
    $d = $c['data'] ?? []; $p = $d['perms'] ?? [];
    if (empty($p['phone']) || empty($d['phone']) || empty($d['resources'][$where === 'seo' ? 'cities' : 'site'])) return null;
    $name = !empty($p['name']) ? trim((string)($d['siteName'] ?? '')) : '';
    if ($name !== '' && !empty($p['initial']) && !empty($d['surnameInitial'])) $name .= ' ' . mb_strtoupper(mb_substr((string)($d['surnameInitial'] ?? ''), 0, 1)) . '.';
    return ['value' => phone_pretty($d['phone']), 'href' => 'tel:' . $d['phone'], 'person' => $name, 'cities' => !empty($d['resources']['cities'])];
}

/* Фильтр перед публикацией. $where: site — content.js (главная), seo — страницы городов и групп (seo.php).
   На вход — данные как в content/*.json */
function consent_publish(string $name, $data, string $where = 'site') {
    if (!in_array($name, ['contacts', 'schedule'], true) || !is_array($data)) return $data;
    try { $items = consent_read()['items']; } catch (Throwable $e) { $items = []; error_log('[aa-consent] ' . $e->getMessage()); }
    $strict = !empty(consent_cfg()['strict']);
    if ($name === 'contacts') {
        foreach (['phones', 'alanonPhones'] as $k) {
            $out = [];
            foreach ($data[$k] ?? [] as $p) {
                $cid = (string)($p['consent'] ?? '');
                if ($cid !== '') {
                    $pub = consent_public_phone($items, $cid, $where);
                    if (!$pub) continue;
                    $p['value'] = $pub['value']; $p['href'] = $pub['href']; $p['person'] = $pub['person'];
                } elseif ($strict && empty($p['org'])) continue;
                unset($p['consent'], $p['org']);
                $out[] = $p;
            }
            $data[$k] = $out;
        }
    } else {
        foreach ($data['groups'] ?? [] as $i => $g) {
            $cid = (string)($g['phoneConsent'] ?? '');
            if ($cid !== '') {
                $pub = consent_public_phone($items, $cid, $where);
                $g['phone'] = $pub ? $pub['value'] : '';
                $g['phonePerson'] = $pub ? $pub['person'] : '';
            } elseif ($strict && empty($g['phoneOrg'])) $g['phone'] = '';
            unset($g['phoneConsent'], $g['phoneOrg']);
            $data['groups'][$i] = $g;
        }
    }
    return $data;
}

/* Где согласие используется на сайте: ['Контакты: Находка', 'Группа «Маяк»'] */
function consent_usage(): array {
    $use = [];
    try {
        $C = read_content('contacts');
        foreach (['phones' => 'Телефоны', 'alanonPhones' => 'Ал-Анон'] as $k => $t) foreach ($C[$k] ?? [] as $p) if (!empty($p['consent'])) $use[$p['consent']][] = $t . ': ' . ($p['label'] ?? '');
        $S = read_content('schedule');
        foreach ($S['groups'] ?? [] as $g) if (!empty($g['phoneConsent'])) $use[$g['phoneConsent']][] = 'Группа «' . ($g['name'] ?? '') . '»';
    } catch (Throwable $e) {}
    return $use;
}

/* Пересобрать content.js, если согласие перестало действовать (отзыв, срок). Вызывать после изменений. */
function consent_rebuild(string $why): void {
    try { build_bundle(); log_event('согласия', 'сайт пересобран', $why); } catch (Throwable $e) { error_log('[aa-consent] rebuild: ' . $e); }
}

/* Удалить запись полностью (и файл копии, если есть).
   Неподписанное приглашение — всегда; подписанное — только отозванное или истёкшее (действующее сначала отзывают).
   Подписанные согласия сами не удаляются: архив хранится (решение Романа 18.12.2026). */
function consent_delete(string $id): array {
    $c = consent_update(function (array &$st) use ($id) {
        $c = $st['items'][$id] ?? null;
        if (!$c) throw new InvalidArgumentException('Запись не найдена.');
        $state = consent_state($c);
        if ($state === 'active') throw new InvalidArgumentException('Действующее согласие сначала нужно отозвать.');
        unset($st['items'][$id]);
        return $c;
    });
    $f = CONSENT_DIR . '/docs/' . $id . '.html';
    if (is_file($f)) @unlink($f);
    if (consent_usage()[$id] ?? null) consent_rebuild('удалено согласие ' . $id);
    return $c;
}

/* Для cron: отметить истёкшие и пересобрать сайт, если что-то поменялось */
function consent_expire_check(): int {
    $n = consent_update(function (array &$s) {
        $n = 0;
        foreach ($s['items'] as $id => $c) {
            $st = consent_state($c);
            if (($c['status'] ?? '') === 'active' && $st === 'expired') { $s['items'][$id]['status'] = 'expired'; $n++; }
            if (($c['status'] ?? '') === 'invited' && $st === 'lapsed') { $s['items'][$id]['status'] = 'lapsed'; unset($s['items'][$id]['pending']); }
            // неподписанные приглашения (отменённые и с истёкшей ссылкой) стираются через 30 дней после создания
            if (in_array($st, ['cancelled', 'lapsed'], true) && strtotime((string)($c['created'] ?? 'now')) < time() - 30 * 86400) unset($s['items'][$id]);
        }
        return $n;
    });
    if ($n) consent_rebuild("истёк срок согласий: $n");
    return $n;
}

/* ---------- текст согласия ---------- */
function ce(string $s): string { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); }

/* HTML документа согласия по данным формы. $sign — блок подписи (после ввода кода) */
function consent_document(array $c, array $sign = []): string {
    $cfg = consent_cfg(); $d = $c['data'] ?? []; $site = rtrim($cfg['site'], '/');
    $op = ce(consent_operator_set() ? $cfg['operator'] : CONSENT_OPERATOR_STUB) . '. Адрес для обращений по персональным данным: ' . ce($cfg['pd_email']);
    $yn = fn($v) => $v ? 'да' : 'нет';
    $h = '';
    if (($c['kind'] ?? 'p1') === 'p1') {
        $p = $d['perms'] ?? []; $r = $d['resources'] ?? [];
        $h .= '<h1>Согласие на обработку персональных данных, разрешённых субъектом персональных данных для распространения</h1>'
            . '<p class="law">ст. 10.1 Федерального закона от 27.07.2006 № 152-ФЗ «О персональных данных»; приказ Роскомнадзора от 24.02.2021 № 18</p>'
            . '<p>Я, <b>' . ce((string)($d['fio'] ?? '')) . '</b>, контактная информация: ' . ce(trim(($d['email'] ?? '') . (($d['phone'] ?? '') ? ', ' . phone_pretty($d['phone']) : ''), ', ')) . ',</p>'
            . '<p>руководствуясь ст. 10.1 Федерального закона № 152-ФЗ, свободно, своей волей и в своём интересе даю согласие оператору — ' . $op . ' — на обработку моих персональных данных, разрешённых мной для распространения, на следующих условиях.</p>'
            . '<p><b>1. Информационные ресурсы оператора</b>, на которых предоставляется доступ неограниченному кругу лиц:</p><ul>'
            . '<li>' . (!empty($r['site']) ? '☑' : '☐') . ' ' . ce($site) . '/ — главная страница, разделы «Расписание собраний» (' . ce($site) . '/#schedule), «Контакты и телефоны» (' . ce($site) . '/#phones), «Онлайн-собрания» (' . ce($site) . '/#online);</li>'
            . '<li>' . (!empty($r['cities']) ? '☑' : '☐') . ' ' . ce($site) . '/cities/ и страницы городов Приморского края на этом сайте;</li>'
            . '<li>' . (!empty($r['print']) ? '☑' : '☐') . ' кроме сайта, печатные расписания и листовки АА Приморского края.</li></ul>'
            . '<p><b>2. Цель обработки:</b> информирование лиц, желающих посетить собрание группы Анонимных Алкоголиков, о способе связаться с группой как её контактное лицо' . (($d['group'] ?? '') !== '' ? ' (группа: ' . ce($d['group']) . ')' : '') . '.</p>'
            . '<p><b>3. Категории и перечень персональных данных.</b> Категория — общие персональные данные.</p>'
            . '<table><tr><th>Персональные данные</th><th>Разрешаю распространять</th><th>Значение</th></tr>'
            . '<tr><td>Имя (без фамилии)</td><td>' . $yn(!empty($p['name'])) . '</td><td>' . (!empty($p['name']) ? ce((string)($d['siteName'] ?? '')) : '—') . '</td></tr>'
            . '<tr><td>Первая буква фамилии</td><td>' . $yn(!empty($p['initial'])) . '</td><td>' . (!empty($p['initial']) ? ce(mb_substr((string)($d['surnameInitial'] ?? ''), 0, 1)) . '.' : '—') . '</td></tr>'
            . '<tr><td>Номер мобильного телефона</td><td>' . $yn(!empty($p['phone'])) . '</td><td>' . (!empty($p['phone']) && !empty($d['phone']) ? phone_pretty($d['phone']) : '—') . '</td></tr>'
            . '<tr><td>Адрес электронной почты</td><td>' . $yn(!empty($p['email'])) . '</td><td>' . (!empty($p['email']) ? ce((string)($d['email'] ?? '')) : '—') . '</td></tr>'
            . '<tr><td>Ник или ссылка в мессенджере</td><td>' . $yn(!empty($p['messenger'])) . '</td><td>' . (!empty($p['messenger']) ? ce((string)($d['messenger'] ?? '')) : '—') . '</td></tr></table>'
            . '<p>Фамилия полностью, отчество, адрес, фото и иные сведения не распространяются. Специальные и биометрические персональные данные не обрабатываются. Я понимаю, что указание моего имени и телефона как контакта группы АА позволяет посторонним людям связать этот номер с сообществом Анонимных Алкоголиков, и соглашаюсь с этим.</p>';
        $c4 = $d['cond4'] ?? 'none';
        $c4t = ['none' => 'не устанавливаю', 'transfer' => 'запрещаю передачу (кроме предоставления доступа) моих персональных данных неограниченному кругу лиц', 'process' => 'запрещаю обработку моих персональных данных неограниченным кругом лиц, кроме получения доступа к ним (в том числе копирование в другие справочники, базы и сайты)', 'other' => 'иные условия: ' . ($d['cond4text'] ?? '')][$c4] ?? '';
        $c5 = $d['cond5'] ?? '';
        $c5t = ['internal' => 'только по внутренней сети, с доступом лишь для уполномоченных служащих оператора', 'networks' => 'с использованием информационно-телекоммуникационных сетей', 'none' => 'без передачи полученных персональных данных'][$c5] ?? 'не указаны';
        $h .= '<p><b>4. Условия и запреты на обработку неограниченным кругом лиц</b> (ч. 9 ст. 10.1 152-ФЗ): ' . ce($c4t) . '.</p>'
            . '<p><b>5. Условия, при которых полученные персональные данные могут передаваться оператором:</b> ' . ce($c5t) . '.</p>'
            . '<p><b>6. Срок действия согласия:</b> с даты подписания на период, пока я являюсь контактным лицом группы, но не более трёх лет, либо до получения оператором требования о прекращении распространения.</p>'
            . '<p><b>7. Прекращение распространения.</b> Я вправе в любое время потребовать прекратить распространение моих персональных данных: по ссылке «Отозвать согласие» из письма с копией этого согласия, направив требование на ' . ce($cfg['pd_email']) . ' с темой «Персональные данные» или передав его письменно служащему, принявшему это согласие. Требование содержит мои ФИО, контактную информацию и перечень данных, распространение которых нужно прекратить (ч. 12 ст. 10.1 152-ФЗ). Действие согласия в указанной части прекращается с момента поступления требования оператору (ч. 13 ст. 10.1); данные, опубликованные на сайте, снимаются автоматически в момент отзыва по ссылке, в остальных случаях — не позднее трёх рабочих дней.</p>';
    } else {
        $h .= '<h1>Согласие на обработку персональных данных (без распространения)</h1>'
            . '<p class="law">ст. 9 Федерального закона от 27.07.2006 № 152-ФЗ «О персональных данных»</p>'
            . '<p>Я, <b>' . ce((string)($d['fio'] ?? '')) . '</b>, контактная информация: ' . ce(trim(($d['email'] ?? '') . (($d['phone'] ?? '') ? ', ' . phone_pretty($d['phone']) : ''), ', ')) . ', служение в группе: ' . ce((string)($d['service'] ?? '')) . (($d['group'] ?? '') !== '' ? ' (группа: ' . ce($d['group']) . ')' : '') . ',</p>'
            . '<p>даю согласие оператору — ' . $op . ' — на обработку моих персональных данных на следующих условиях.</p>'
            . '<p><b>1. Цель:</b> связь районного комитета и служащих АА Приморского края с группой, передача информации о служении, проверка и обновление сведений о группе на сайте ' . ce(preg_replace('#^https?://#', '', $site)) . '.</p>'
            . '<p><b>2. Перечень данных:</b> имя, фамилия, номер телефона, адрес электронной почты, служение в группе.</p>'
            . '<p><b>3. Действия с данными:</b> сбор, запись, систематизация, хранение, уточнение, использование, удаление и уничтожение, с использованием средств автоматизации и без них. Доступ имеют только уполномоченные служащие районного комитета. Распространение и передача третьим лицам не допускаются.</p>'
            . '<p><b>4. Срок:</b> на период исполнения мной служения в группе, но не более трёх лет, либо до отзыва согласия. После окончания срока или отзыва данные удаляются.</p>'
            . '<p><b>5. Отзыв:</b> согласие отзывается по ссылке «Отозвать согласие» из письма с копией этого согласия, письменным заявлением на ' . ce($cfg['pd_email']) . ' с темой «Персональные данные» или служащему, принявшему согласие (ч. 2 ст. 9 152-ФЗ).</p>';
    }
    $h .= '<p><b>Подписание.</b> Я подписываю это согласие простой электронной подписью: вводом одноразового кода, отправленного на мой адрес электронной почты ' . ce((string)($d['email'] ?? '')) . '. ' . consent_pep_text() . '</p>';
    if ($sign) {
        $h .= '<div class="sign"><p><b>Подписано простой электронной подписью</b></p><table>'
            . '<tr><td>Подписант</td><td>' . ce((string)($d['fio'] ?? '')) . '</td></tr>'
            . '<tr><td>Код отправлен на</td><td>' . ce((string)($d['email'] ?? '')) . '</td></tr>'
            . '<tr><td>Дата и время подписания</td><td>' . ce(vl_time($sign['at'])) . '</td></tr>'
            . '<tr><td>IP-адрес</td><td>' . ce($sign['ip']) . '</td></tr>'
            . '<tr><td>Номер согласия</td><td>' . ce((string)$c['id']) . '</td></tr>'
            . '<tr><td>Контрольная сумма текста (SHA-256)</td><td class="hash">' . ce($sign['docHash']) . '</td></tr>'
            . '<tr><td>Действует до</td><td>' . ce((new DateTime($sign['expiresAt']))->setTimezone(new DateTimeZone(CONSENT_TZ))->format('d.m.Y')) . '</td></tr>'
            . '<tr><td>Согласие принял</td><td>' . ce((string)($c['label'] ?? '')) . ' (приглашение служащего, логин ' . ce((string)($c['createdBy'] ?? '')) . ')</td></tr>'
            . '</table></div>';
    }
    return $h;
}
function consent_pep_text(): string {
    return 'Соглашение о простой электронной подписи (ч. 2 ст. 6 Федерального закона от 06.04.2011 № 63-ФЗ): ключом простой электронной подписи является одноразовый код, который оператор направляет на указанный мной адрес электронной почты; подписант определяется по этому адресу и личной ссылке-приглашению. Я обязуюсь не передавать код другим лицам. Документ, подписанный таким кодом, признаётся равнозначным документу на бумаге, подписанному моей собственноручной подписью.';
}
/* Полная HTML-страница копии (для письма и архива) */
function consent_document_page(array $c, array $sign = []): string {
    return "<!doctype html>\n<html lang=\"ru\"><head><meta charset=\"utf-8\"><title>Согласие " . ce((string)$c['id']) . '</title><style>'
        . 'body{font:15px/1.5 Georgia,serif;max-width:760px;margin:24px auto;padding:0 16px;color:#111}h1{font-size:20px}.law{color:#555;font-size:13px}'
        . 'table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #bbb;padding:4px 8px;text-align:left;vertical-align:top}'
        . '.sign{border:2px solid #1d4ed8;padding:8px 12px;margin-top:16px}.hash{font:12px monospace;word-break:break-all}'
        . '</style></head><body>' . consent_document($c, $sign) . '</body></html>';
}

/* ---------- почта ---------- */
function mail_header_enc(string $s): string { return '=?UTF-8?B?' . base64_encode($s) . '?='; }
/* Отправить письмо. $attach: [['name' => 'x.html', 'type' => 'text/html', 'data' => '…']] */
function send_mail(string $to, string $subject, string $text, array $attach = []): void {
    if (!filter_var($to, FILTER_VALIDATE_EMAIL)) throw new InvalidArgumentException('Неверный адрес почты.');
    $m = mail_cfg();
    $from = $m['from']; $host = substr(strrchr($from, '@') ?: '@aa25.ru', 1);
    $headers = [
        'From: ' . mail_header_enc($m['from_name']) . ' <' . $from . '>',
        'Reply-To: ' . consent_cfg()['pd_email'],
        'Date: ' . date('r'),
        'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . $host . '>',
        'MIME-Version: 1.0',
    ];
    $textPart = "Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($text));
    if ($attach) {
        $b = 'b' . bin2hex(random_bytes(12));
        $headers[] = 'Content-Type: multipart/mixed; boundary="' . $b . '"';
        $body = "--$b\r\n" . $textPart;
        foreach ($attach as $a) {
            $body .= "--$b\r\nContent-Type: {$a['type']}; charset=UTF-8; name=\"{$a['name']}\"\r\nContent-Disposition: attachment; filename=\"{$a['name']}\"\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($a['data']));
        }
        $body .= "--$b--\r\n";
    } else {
        $headers[] = 'Content-Type: text/plain; charset=UTF-8';
        $headers[] = 'Content-Transfer-Encoding: base64';
        $body = chunk_split(base64_encode($text));
    }
    $subj = mail_header_enc($subject);
    switch ($m['mode']) {
        case 'file':
            consent_dir_ready();
            if (!is_dir(CONSENT_DIR . '/outbox')) mkdir(CONSENT_DIR . '/outbox', 0700, true);
            file_put_contents(CONSENT_DIR . '/outbox/' . date('Ymd-His') . '-' . bin2hex(random_bytes(3)) . '.eml', "To: $to\r\nSubject: $subj\r\n" . implode("\r\n", $headers) . "\r\n\r\n" . $body);
            return;
        case 'smtp':
            smtp_send($m, $to, "To: $to\r\nSubject: $subj\r\n" . implode("\r\n", $headers) . "\r\n\r\n" . $body);
            return;
        default:
            // mail() сам добавляет To и Subject; -f задаёт адрес возврата (иначе часть ящиков режет письмо)
            if (!mail($to, $subj, $body, implode("\r\n", $headers), '-f' . $from)) throw new RuntimeException('Почта не отправилась (mail). Проверьте настройки почты на хостинге.');
    }
}
function smtp_send(array $m, string $to, string $msg): void {
    $remote = ($m['smtp_secure'] === 'ssl' ? 'ssl://' : '') . $m['smtp_host'] . ':' . (int)$m['smtp_port'];
    $fp = @stream_socket_client($remote, $errno, $err, 15);
    if (!$fp) throw new RuntimeException("Нет связи с почтовым сервером: $err");
    stream_set_timeout($fp, 20);
    $read = function () use ($fp) { $out = ''; while (($l = fgets($fp, 1024)) !== false) { $out .= $l; if (isset($l[3]) && $l[3] === ' ') break; } return $out; };
    $cmd = function (string $c, array $ok) use ($fp, $read) { if ($c !== '') fwrite($fp, $c . "\r\n"); $r = $read(); if (!in_array((int)substr($r, 0, 3), $ok, true)) throw new RuntimeException('Почтовый сервер ответил: ' . trim(mb_substr($r, 0, 200))); return $r; };
    try {
        $cmd('', [220]);
        $cmd('EHLO aa25.ru', [250]);
        if ($m['smtp_secure'] === 'tls') {
            $cmd('STARTTLS', [220]);
            if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) throw new RuntimeException('Не удалось включить шифрование.');
            $cmd('EHLO aa25.ru', [250]);
        }
        if ($m['smtp_user'] !== '') { $cmd('AUTH LOGIN', [334]); $cmd(base64_encode($m['smtp_user']), [334]); $cmd(base64_encode($m['smtp_pass']), [235]); }
        $cmd('MAIL FROM:<' . $m['from'] . '>', [250]);
        $cmd('RCPT TO:<' . $to . '>', [250, 251]);
        $cmd('DATA', [354]);
        $cmd(preg_replace('/^\./m', '..', $msg) . "\r\n.", [250]);
        $cmd('QUIT', [221]);
    } finally { fclose($fp); }
}

/* ---------- подписание (страница soglasie.php) ---------- */
/* Проверка формы. Возвращает [данные, ошибки] */
function consent_form_data(string $kind, array $f): array {
    $err = [];
    $t = fn($k, $max = 200) => mb_substr(trim(preg_replace('/\s+/u', ' ', (string)($f[$k] ?? ''))), 0, $max);
    $d = ['fio' => $t('fio', 150), 'email' => mb_strtolower($t('email', 120)), 'phone' => '', 'group' => $t('group', 120)];
    if (!preg_match('/^[\p{L}\-\' ]{2,}( [\p{L}\-\' .]+){1,3}$/u', $d['fio'])) $err['fio'] = 'Напишите фамилию, имя и отчество полностью.';
    if (!filter_var($d['email'], FILTER_VALIDATE_EMAIL)) $err['email'] = 'Нужна почта: на неё придёт код для подписи.';
    $rawPhone = $t('phone', 40);
    if ($rawPhone !== '') { $d['phone'] = phone_norm($rawPhone); if ($d['phone'] === '') $err['phone'] = 'Телефон в формате +7 9XX XXX-XX-XX.'; }
    if ($kind === 'p2') {
        $d['service'] = $t('service', 120);
        if ($d['service'] === '') $err['service'] = 'Укажите служение (ведущий, ПСО и т. п.).';
        if ($d['phone'] === '' && !isset($err['phone'])) $err['phone'] = 'Укажите телефон для связи.';
    } else {
        $perms = [];
        foreach (['name', 'initial', 'phone', 'email', 'messenger'] as $k) {
            $v = (string)($f['perm_' . $k] ?? '');
            if ($v !== 'yes' && $v !== 'no') $err['perm_' . $k] = 'Отметьте «да» или «нет».';
            $perms[$k] = $v === 'yes';
        }
        $d['perms'] = $perms;
        $d['siteName'] = $t('siteName', 40);
        $d['surnameInitial'] = mb_strtoupper(mb_substr($t('surnameInitial', 5), 0, 1));
        $d['messenger'] = $t('messenger', 150);
        if ($perms['name'] && !preg_match('/^[\p{L}\-]{2,30}$/u', $d['siteName'])) $err['siteName'] = 'Напишите одно имя, как показать на сайте, без фамилии.';
        if ($perms['initial'] && !preg_match('/^\p{Lu}$/u', $d['surnameInitial'])) $err['surnameInitial'] = 'Одна буква.';
        if ($perms['phone'] && $d['phone'] === '' && !isset($err['phone'])) $err['phone'] = 'Вы разрешили публиковать телефон — укажите его.';
        if ($perms['messenger'] && $d['messenger'] === '') $err['messenger'] = 'Укажите ник или ссылку.';
        if (!$perms['name']) $d['siteName'] = '';
        if (!$perms['initial']) $d['surnameInitial'] = '';
        if (!$perms['messenger']) $d['messenger'] = '';
        $d['resources'] = ['site' => !empty($f['res_site']), 'cities' => !empty($f['res_cities']), 'print' => !empty($f['res_print'])];
        if (!array_filter($d['resources'])) $err['res'] = 'Отметьте хотя бы одно место, где можно показывать данные.';
        $d['cond4'] = in_array($f['cond4'] ?? 'none', ['none', 'transfer', 'process', 'other'], true) ? (string)($f['cond4'] ?? 'none') : 'none';
        $d['cond4text'] = $d['cond4'] === 'other' ? $t('cond4text', 300) : '';
        if ($d['cond4'] === 'other' && $d['cond4text'] === '') $err['cond4text'] = 'Опишите условия.';
        $d['cond5'] = in_array($f['cond5'] ?? '', ['internal', 'networks', 'none'], true) ? (string)$f['cond5'] : '';
    }
    if (empty($f['agree'])) $err['agree'] = 'Подтвердите, что прочитали согласие.';
    if (empty($f['pep'])) $err['pep'] = 'Без этого согласие нельзя подписать кодом.';
    return [$d, $err];
}

function consent_code_hash(array $store, string $id, string $code): string { return hash_hmac('sha256', $id . '|' . $code, $store['secret']); }

/* Шаг 1: сохранить заполненную форму и отправить код. Возвращает адрес, куда ушёл код */
function consent_send_code(string $token, array $data): string {
    if (!consent_operator_set()) throw new InvalidArgumentException('Подписание пока недоступно: в согласии ещё не указан оператор персональных данных. Служащий сообщит, когда можно будет подписать.');
    $code = (string)random_int(100000, 999999);
    $c = consent_update(function (array &$st) use ($token, $data, $code) {
        $id = consent_find($st, 'tokenHash', $token);
        if (!$id || consent_state($st['items'][$id]) !== 'invited') throw new InvalidArgumentException('Ссылка больше не действует. Попросите служащего прислать новую.');
        $c = &$st['items'][$id];
        $sends = array_values(array_filter($c['sends'] ?? [], fn($t) => $t > time() - 86400));
        if (count($sends) >= CONSENT_CODE_SENDS) throw new InvalidArgumentException('Слишком много писем с кодом за сутки. Попробуйте завтра или попросите служащего прислать новую ссылку.');
        if ($sends && end($sends) > time() - CONSENT_CODE_GAP) throw new InvalidArgumentException('Код уже отправлен. Новый можно запросить через минуту.');
        $sends[] = time();
        $c['sends'] = $sends;
        $doc = consent_document(array_replace($c, ['data' => $data]));
        $c['pending'] = ['data' => $data, 'docHash' => hash('sha256', $doc), 'code' => consent_code_hash($st, $id, $code), 'exp' => time() + CONSENT_CODE_MIN * 60, 'tries' => 0];
        return $c;
    });
    send_mail($data['email'], 'Код для подписи согласия: ' . $code,
        "Ваш код для подписи согласия на обработку персональных данных: $code\n\n"
        . 'Код действует ' . CONSENT_CODE_MIN . " минут. Никому его не сообщайте: ввод кода равнозначен вашей подписи.\n"
        . "Если вы ничего не подписывали, просто удалите это письмо.\n");
    return $data['email'];
}

/* Шаг 2: проверить код и подписать. Возвращает запись согласия */
function consent_verify(string $token, string $code): array {
    $code = preg_replace('/\D/', '', $code);
    $revoke = consent_token();
    $res = consent_update(function (array &$st) use ($token, $code, $revoke) {
        $id = consent_find($st, 'tokenHash', $token);
        if (!$id || consent_state($st['items'][$id]) !== 'invited') return ['err' => 'Ссылка больше не действует. Попросите служащего прислать новую.'];
        $c = &$st['items'][$id];
        $p = $c['pending'] ?? null;
        if (!$p) return ['err' => 'Сначала заполните форму и получите код.'];
        if ($p['exp'] < time()) { unset($c['pending']); return ['err' => 'Время кода вышло. Запросите новый код.', 'restart' => true]; }
        if (!hash_equals($p['code'], consent_code_hash($st, $id, $code))) {
            $c['pending']['tries']++;
            if ($c['pending']['tries'] >= CONSENT_CODE_TRIES) { unset($c['pending']); return ['err' => 'Код введён неверно ' . CONSENT_CODE_TRIES . ' раз. Запросите новый код.', 'restart' => true]; }
            return ['err' => 'Неверный код. Осталось попыток: ' . (CONSENT_CODE_TRIES - $c['pending']['tries']) . '.'];
        }
        $now = date('c');
        $c['data'] = $p['data'];
        $sign = ['at' => $now, 'ip' => client_ip(), 'docHash' => $p['docHash'], 'expiresAt' => date('c', strtotime('+' . CONSENT_YEARS . ' years'))];
        if (hash('sha256', consent_document($c)) !== $p['docHash']) return ['err' => 'Текст согласия изменился. Заполните форму ещё раз.', 'restart' => true];
        $c['status'] = 'active';
        $c['signedAt'] = $now; $c['signedIp'] = $sign['ip']; $c['signedUa'] = mb_substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 300);
        $c['signCodeHash'] = $p['code']; $c['docHash'] = $p['docHash']; $c['expiresAt'] = $sign['expiresAt'];
        $c['revokeHash'] = consent_hash($revoke);
        unset($c['pending'], $c['tokenHash'], $c['sends']);
        $page = consent_document_page($c, $sign);
        atomic_write(CONSENT_DIR . '/docs/' . $id . '.html', $page);
        @chmod(CONSENT_DIR . '/docs/' . $id . '.html', 0600);
        return ['c' => $c, 'page' => $page];
    });
    if (isset($res['err'])) return $res;
    $c = $res['c'];
    log_event('согласия', 'согласие подписано', $c['id'] . ' ' . ($c['label'] ?? ''));
    if (consent_usage()[$c['id']] ?? null) consent_rebuild('подписано согласие ' . $c['id']);
    $url = rtrim(consent_cfg()['site'], '/') . '/soglasie.php?r=' . $revoke;
    $att = [['name' => 'soglasie-' . $c['id'] . '.html', 'type' => 'text/html', 'data' => $res['page']]];
    try {
        send_mail($c['data']['email'], 'Ваше согласие подписано — копия',
            "Вы подписали согласие на обработку персональных данных (номер {$c['id']}). Копия — во вложении, сохраните её.\n\n"
            . "Отозвать согласие можно в любой момент по ссылке (никому её не пересылайте):\n$url\n\n"
            . 'Срок действия — до ' . (new DateTime($c['expiresAt']))->setTimezone(new DateTimeZone(CONSENT_TZ))->format('d.m.Y') . ".\n", $att);
    } catch (Throwable $e) { error_log('[aa-consent] copy: ' . $e->getMessage()); }
    $n = consent_cfg()['notify'];
    if ($n !== '') try { send_mail($n, 'Подписано согласие ' . $c['id'] . ': ' . ($c['label'] ?? ''), "Подписано согласие {$c['id']} ({$c['label']}). Копия во вложении. Привяжите его к телефону в админке: Расписание → группа или Контакты → Телефоны.\n", $att); } catch (Throwable $e) { error_log('[aa-consent] notify: ' . $e->getMessage()); }
    return ['ok' => true, 'c' => $c];
}

/* Отзыв: по ссылке из письма или служащим по письменному требованию. Номер с сайта снимается сразу */
function consent_revoke(string $id, string $note, ?string $byToken = null): array {
    $c = consent_update(function (array &$st) use ($id, $note, $byToken) {
        if ($byToken !== null) $id = consent_find($st, 'revokeHash', $byToken) ?? '';
        $c = $st['items'][$id] ?? null;
        if (!$c || !in_array(consent_state($c), ['active', 'expired'], true)) throw new InvalidArgumentException('Согласие не найдено или уже не действует.');
        $c['status'] = 'revoked'; $c['revokedAt'] = date('c'); $c['revokeNote'] = $note; $c['revokeIp'] = client_ip();
        unset($c['revokeHash']);
        $st['items'][$id] = $c;
        return $c;
    });
    consent_rebuild('отозвано согласие ' . $c['id']);
    $msg = "Согласие {$c['id']} отозвано " . vl_time($c['revokedAt']) . ". Данные по нему сняты с сайта.\n";
    try { if (!empty($c['data']['email'])) send_mail($c['data']['email'], 'Согласие отозвано', $msg . "Если вы этого не делали, напишите на " . consent_cfg()['pd_email'] . ".\n"); } catch (Throwable $e) {}
    $n = consent_cfg()['notify'];
    if ($n !== '') try { send_mail($n, 'Отозвано согласие ' . $c['id'] . ': ' . ($c['label'] ?? ''), $msg . 'Основание: ' . $note . "\nУберите эти данные и из печатных расписаний, если они там есть.\n"); } catch (Throwable $e) {}
    return $c;
}
