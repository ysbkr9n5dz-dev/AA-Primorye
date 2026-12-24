<?php
/* Электронное согласие на обработку ПДн: страница по личной ссылке из приглашения.
 *   ?t=<ключ>  — заполнить и подписать кодом с почты
 *   ?r=<ключ>  — отозвать подписанное согласие (ссылка из письма с копией)
 * Без ключа страница ничего не показывает и не индексируется. Логика — admin/consent-lib.php.
 */
declare(strict_types=1);
require __DIR__ . '/admin/lib.php';

header('X-Robots-Tag: noindex, nofollow');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');          // ключ в адресе не должен уходить на чужие сайты
header('Cache-Control: private, no-store');
header("Content-Security-Policy: default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");

$cfg = consent_cfg();
$token = (string)($_POST['t'] ?? $_GET['t'] ?? '');
$rtoken = (string)($_POST['r'] ?? $_GET['r'] ?? '');
$action = (string)($_POST['action'] ?? '');
$isPost = ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST';

function page(string $title, string $body): void {
    $css = 'assets/styles/soglasie.css?v=' . @filemtime(__DIR__ . '/assets/styles/soglasie.css');
    echo '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
        . '<meta name="robots" content="noindex, nofollow"><title>' . ce($title) . ' — АА Приморья</title>'
        . '<link rel="icon" href="favicon.ico"><link rel="stylesheet" href="' . ce($css) . '"></head><body><main class="wrap">'
        . '<p class="brand"><img src="assets/images/icon-192.png" alt="" width="40" height="40"> Анонимные Алкоголики Приморского края</p>'
        . $body . '</main></body></html>';
    exit;
}
function dead(string $why = ''): void {
    http_response_code(404);
    page('Ссылка не действует', '<h1>Ссылка не действует</h1><p>' . ce($why ?: 'Ссылка неверная, устарела или согласие по ней уже подписано.') . '</p><p>Если вам нужно подписать согласие, попросите служащего, который прислал ссылку, сделать новую. Вопросы о персональных данных: <a href="mailto:' . ce(consent_cfg()['pd_email']) . '">' . ce(consent_cfg()['pd_email']) . '</a>.</p>');
}
function invite_by_token(string $token): ?array {
    try { $st = consent_read(); } catch (Throwable $e) { return null; }
    $id = consent_find($st, 'tokenHash', $token);
    return $id ? $st['items'][$id] : null;
}

/* ---------- отзыв ---------- */
if ($rtoken !== '') {
    try { $st = consent_read(); $id = consent_find($st, 'revokeHash', $rtoken); } catch (Throwable $e) { $id = null; }
    $c = $id ? $st['items'][$id] : null;
    if (!$c || !in_array(consent_state($c), ['active', 'expired'], true)) dead('Согласие по этой ссылке уже отозвано или не найдено.');
    if ($isPost && $action === 'revoke') {
        try { consent_revoke('', 'отзыв по ссылке из письма', $rtoken); } catch (Throwable $e) { dead($e->getMessage()); }
        page('Согласие отозвано', '<h1>Согласие отозвано</h1><p>Ваши данные сняты с сайта. Подтверждение отправлено на вашу почту.</p><p>Если данные были в печатных расписаниях, служащие уберут их при следующей печати.</p>');
    }
    $d = $c['data'] ?? [];
    page('Отзыв согласия', '<h1>Отозвать согласие?</h1><p>Согласие № ' . ce($c['id']) . ' от ' . ce(vl_time((string)$c['signedAt'])) . ', ' . ce((string)($d['fio'] ?? '')) . '.</p>'
        . '<p>После отзыва ваше имя и телефон сразу пропадут с сайта. Вернуть их можно только новым согласием.</p>'
        . '<form method="post" action="soglasie.php"><input type="hidden" name="r" value="' . ce($rtoken) . '"><input type="hidden" name="action" value="revoke">'
        . '<button class="btn danger" type="submit">Отозвать согласие</button></form>');
}

/* ---------- подписание ---------- */
$c = invite_by_token($token);
if (!$c || consent_state($c) !== 'invited') dead();
$kind = $c['kind'];
$errors = []; $notice = ''; $values = $c['pending']['data'] ?? ['group' => $c['group'] ?? '', 'email' => $c['email'] ?? ''];
$step = (!empty($c['pending']) && $c['pending']['exp'] > time()) ? 'code' : 'form';

if ($isPost) {
    try {
        switch ($action) {
            case 'send':
                [$data, $errors] = consent_form_data($kind, $_POST);
                $values = form_values($kind, $data, $_POST);
                if ($errors) { $step = 'form'; break; }
                consent_send_code($token, $data);
                $c = invite_by_token($token); $step = 'code';
                $notice = 'Код отправлен на ' . $data['email'] . '. Проверьте и папку «Спам».';
                break;
            case 'resend':
                if (empty($c['pending']['data'])) { $step = 'form'; break; }
                consent_send_code($token, $c['pending']['data']);
                $c = invite_by_token($token); $step = 'code';
                $notice = 'Новый код отправлен на ' . $c['pending']['data']['email'] . '.';
                break;
            case 'edit':
                $step = 'form';
                break;
            case 'verify':
                $r = consent_verify($token, (string)($_POST['code'] ?? ''));
                if (!empty($r['ok'])) {
                    $sc = $r['c'];
                    page('Согласие подписано', '<h1>Согласие подписано</h1><p>Спасибо! Согласие № ' . ce($sc['id']) . ' подписано ' . ce(vl_time($sc['signedAt'])) . '.</p>'
                        . '<p>Копия отправлена на ' . ce($sc['data']['email']) . '. В письме есть ссылка, по которой согласие можно отозвать в любой момент.</p>'
                        . ($sc['kind'] === 'p1' ? '<p>Ваши данные появятся на сайте, когда служащий привяжет согласие к контакту группы.</p>' : ''));
                }
                $c = invite_by_token($token);
                if (!$c || consent_state($c) !== 'invited') dead();
                $errors['code'] = $r['err'];
                $step = !empty($r['restart']) ? 'form' : 'code';
                break;
        }
    } catch (InvalidArgumentException $e) {
        $errors['top'] = $e->getMessage();
    } catch (Throwable $e) {
        error_log('[aa-consent] ' . $e);
        $errors['top'] = 'Не получилось отправить письмо с кодом. Попробуйте позже или напишите на ' . $cfg['pd_email'] . '.';
    }
}

function form_values(string $kind, array $data, array $post): array {
    $v = $data;
    if ($kind === 'p1') foreach (['name', 'initial', 'phone', 'email', 'messenger'] as $k) $v['permRaw'][$k] = (string)($post['perm_' . $k] ?? '');
    $v['phoneRaw'] = (string)($post['phone'] ?? '');
    $v['siteName'] = trim((string)($post['siteName'] ?? '')); $v['surnameInitial'] = trim((string)($post['surnameInitial'] ?? '')); $v['messenger'] = trim((string)($post['messenger'] ?? ''));
    $v['agree'] = !empty($post['agree']); $v['pep'] = !empty($post['pep']);
    return $v;
}
function err(array $e, string $k): string { return isset($e[$k]) ? '<p class="err" role="alert">' . ce($e[$k]) . '</p>' : ''; }
function val(array $v, string $k): string { return ce((string)($v[$k] ?? '')); }

$title = $kind === 'p1' ? 'Согласие на публикацию контакта группы' : 'Согласие для связи комитета с группой';

if ($step === 'code') {
    $p = $c['pending'];
    $doc = consent_document(array_replace($c, ['data' => $p['data']]));
    page($title, '<h1>Проверьте текст и подпишите кодом</h1>'
        . ($notice ? '<p class="ok" role="status">' . ce($notice) . '</p>' : '') . err($errors, 'top')
        . '<article class="doc">' . $doc . '</article>'
        . '<form method="post" action="soglasie.php" class="code-form"><input type="hidden" name="t" value="' . ce($token) . '"><input type="hidden" name="action" value="verify">'
        . '<label for="code">Код из письма (6 цифр)</label><input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" maxlength="7" required autofocus>'
        . err($errors, 'code')
        . '<button class="btn primary" type="submit">Подписать</button></form>'
        . '<form method="post" action="soglasie.php" class="row-forms"><input type="hidden" name="t" value="' . ce($token) . '">'
        . '<button class="btn line" name="action" value="resend" type="submit">Прислать код ещё раз</button>'
        . '<button class="btn line" name="action" value="edit" type="submit">Исправить данные</button></form>');
}

/* форма */
$v = $values; $pr = $v['permRaw'] ?? array_map(fn($x) => $x ? 'yes' : 'no', $v['perms'] ?? []);
$res = $v['resources'] ?? ['site' => true, 'cities' => true, 'print' => false];
$yn = function (string $k, string $label, string $hint = '') use ($pr, $errors) {
    $cur = $pr[$k] ?? '';
    return '<fieldset class="yn"><legend>' . ce($label) . ($hint ? ' <span class="hint">' . ce($hint) . '</span>' : '') . '</legend>'
        . '<label><input type="radio" name="perm_' . $k . '" value="yes"' . ($cur === 'yes' ? ' checked' : '') . ' required> да</label>'
        . '<label><input type="radio" name="perm_' . $k . '" value="no"' . ($cur === 'no' ? ' checked' : '') . '> нет</label>' . err($errors, 'perm_' . $k) . '</fieldset>';
};
$chk = fn(string $name, bool $on, string $text) => '<label class="check"><input type="checkbox" name="' . $name . '" value="1"' . ($on ? ' checked' : '') . '> <span>' . $text . '</span></label>';
$radio = fn(string $name, string $value, string $cur, string $text) => '<label class="check"><input type="radio" name="' . $name . '" value="' . $value . '"' . ($cur === $value ? ' checked' : '') . '> <span>' . $text . '</span></label>';
$op = ce(consent_operator_set() ? $cfg['operator'] : CONSENT_OPERATOR_STUB) . '. Адрес для обращений по персональным данным: <a href="mailto:' . ce($cfg['pd_email']) . '">' . ce($cfg['pd_email']) . '</a>';
$site = ce(rtrim($cfg['site'], '/'));

$h = '<h1>' . ce($title) . '</h1>'
    . '<p class="lead">Вас пригласили как контактное лицо: <b>' . ce((string)$c['label']) . '</b>. Ссылка личная, действует до ' . ce((new DateTime($c['inviteExpires']))->setTimezone(new DateTimeZone(CONSENT_TZ))->format('d.m.Y')) . '.</p>'
    . ($kind === 'p1'
        ? '<p>Согласие нужно по закону (ст. 10.1 152-ФЗ), чтобы показывать ваше имя и телефон на сайте как контакт группы. Фамилия полностью нужна только для самого согласия и на сайте не показывается. На сайте будет только то, где вы отметите «да».</p>'
        : '<p>Эти данные нужны районному комитету для связи с группой. На сайте и в печатных материалах они не публикуются (ст. 9 152-ФЗ).</p>')
    . (consent_operator_set() ? '' : '<p class="err" role="alert">Подписание пока недоступно: ещё не указан оператор персональных данных. Форму можно посмотреть, но код не придёт.</p>')
    . err($errors, 'top')
    . '<form method="post" action="soglasie.php" class="form" novalidate><input type="hidden" name="t" value="' . ce($token) . '"><input type="hidden" name="action" value="send">'
    . '<p class="op">Оператор: ' . $op . '.</p>'
    . '<h2>Кто даёт согласие</h2>'
    . '<div class="field"><label for="fio">Фамилия, имя, отчество полностью</label><input id="fio" name="fio" value="' . val($v, 'fio') . '" autocomplete="name" required>' . err($errors, 'fio') . '</div>'
    . '<div class="field"><label for="email">Электронная почта <span class="hint">на неё придёт код для подписи и копия согласия</span></label><input id="email" name="email" type="email" value="' . val($v, 'email') . '" autocomplete="email" required>' . err($errors, 'email') . '</div>'
    . '<div class="field"><label for="phone">Мобильный телефон</label><input id="phone" name="phone" type="tel" value="' . ce((string)($v['phoneRaw'] ?? (!empty($v['phone']) ? phone_pretty($v['phone']) : ''))) . '" placeholder="+7 9XX XXX-XX-XX" autocomplete="tel">' . err($errors, 'phone') . '</div>'
    . '<div class="field"><label for="group">Группа <span class="hint">необязательно</span></label><input id="group" name="group" value="' . val($v, 'group') . '">' . '</div>';

if ($kind === 'p2') {
    $h .= '<div class="field"><label for="service">Служение в группе</label><input id="service" name="service" value="' . val($v, 'service') . '" placeholder="ведущий, представитель группы (ПСО)">' . err($errors, 'service') . '</div>'
        . '<h2>Условия</h2><ol class="terms">'
        . '<li><b>Цель:</b> связь районного комитета и служащих АА Приморского края с группой, передача информации о служении, проверка и обновление сведений о группе на сайте.</li>'
        . '<li><b>Данные:</b> имя, фамилия, номер телефона, адрес электронной почты, служение в группе.</li>'
        . '<li><b>Действия:</b> сбор, запись, систематизация, хранение, уточнение, использование, удаление и уничтожение, с использованием средств автоматизации и без них. Доступ только у уполномоченных служащих районного комитета. Распространение и передача третьим лицам не допускаются.</li>'
        . '<li><b>Срок:</b> пока вы несёте служение в группе, но не более трёх лет, либо до отзыва.</li>'
        . '<li><b>Отзыв:</b> по ссылке из письма с копией согласия, письмом на ' . ce($cfg['pd_email']) . ' с темой «Персональные данные» или служащему, принявшему согласие.</li></ol>';
} else {
    $h .= '<h2>1. Где можно показывать данные</h2>' . err($errors, 'res')
        . $chk('res_site', !empty($res['site']), 'сайт ' . $site . ': расписание собраний, «Контакты и телефоны», «Онлайн-собрания»')
        . $chk('res_cities', !empty($res['cities']), $site . '/cities/ и страницы городов Приморского края')
        . $chk('res_print', !empty($res['print']), 'кроме сайта, печатные расписания и листовки АА Приморского края')
        . '<h2>2. Цель</h2><p>Информирование людей, которые хотят прийти на собрание группы Анонимных Алкоголиков, о том, как связаться с группой через вас как контактное лицо.</p>'
        . '<h2>3. Что разрешаю показывать</h2><p class="hint">По каждой строке отметьте «да» или «нет».</p>'
        . $yn('name', 'Имя (без фамилии)')
        . '<div class="field sub"><label for="siteName">Имя, как показать на сайте</label><input id="siteName" name="siteName" value="' . val($v, 'siteName') . '" placeholder="Сергей">' . err($errors, 'siteName') . '</div>'
        . $yn('initial', 'Первая буква фамилии')
        . '<div class="field sub short"><label for="surnameInitial">Буква</label><input id="surnameInitial" name="surnameInitial" value="' . val($v, 'surnameInitial') . '" maxlength="1">' . err($errors, 'surnameInitial') . '</div>'
        . $yn('phone', 'Номер мобильного телефона', 'тот, что указан выше')
        . $yn('email', 'Адрес электронной почты', 'тот, что указан выше')
        . $yn('messenger', 'Ник или ссылка в мессенджере (Max, Telegram, WhatsApp)')
        . '<div class="field sub"><label for="messenger">Ник или ссылка</label><input id="messenger" name="messenger" value="' . val($v, 'messenger') . '">' . err($errors, 'messenger') . '</div>'
        . '<p class="note">Фамилия полностью, отчество, адрес, фото и иные сведения не распространяются. Специальные и биометрические данные не обрабатываются. Указание имени и телефона как контакта группы АА позволяет посторонним людям связать этот номер с сообществом Анонимных Алкоголиков.</p>'
        . '<h2>4. Условия и запреты для тех, кто увидит данные <span class="hint">по желанию</span></h2>'
        . $radio('cond4', 'none', $v['cond4'] ?? 'none', 'не устанавливаю')
        . $radio('cond4', 'transfer', $v['cond4'] ?? '', 'запрещаю передачу (кроме предоставления доступа) моих данных неограниченному кругу лиц')
        . $radio('cond4', 'process', $v['cond4'] ?? '', 'запрещаю обработку неограниченным кругом лиц, кроме получения доступа (в том числе копирование в другие справочники, базы и сайты)')
        . $radio('cond4', 'other', $v['cond4'] ?? '', 'иные условия:')
        . '<div class="field sub"><label for="cond4text" class="sr">Иные условия</label><input id="cond4text" name="cond4text" value="' . val($v, 'cond4text') . '">' . err($errors, 'cond4text') . '</div>'
        . '<h2>5. Как оператор может передавать данные <span class="hint">по желанию</span></h2>'
        . $radio('cond5', 'internal', $v['cond5'] ?? '', 'только по внутренней сети, с доступом лишь для уполномоченных служащих оператора')
        . $radio('cond5', 'networks', $v['cond5'] ?? '', 'с использованием информационно-телекоммуникационных сетей')
        . $radio('cond5', 'none', $v['cond5'] ?? '', 'без передачи полученных данных')
        . '<h2>6. Срок и отзыв</h2><p>Согласие действует, пока вы контактное лицо группы, но не более трёх лет. Отозвать его можно в любой момент: по ссылке из письма с копией согласия (данные пропадут с сайта сразу), письмом на ' . ce($cfg['pd_email']) . ' с темой «Персональные данные» или служащему, принявшему согласие.</p>';
}
$h .= '<h2>Подпись</h2>'
    . $chk('agree', !empty($v['agree']), 'Я прочитал(а) условия согласия и согласен(на) с ними.') . err($errors, 'agree')
    . $chk('pep', !empty($v['pep']), 'Я подписываю согласие простой электронной подписью: кодом, который придёт на мою почту. ' . ce(consent_pep_text())) . err($errors, 'pep')
    . '<p class="hint">После нажатия кнопки вы увидите итоговый текст согласия и введёте код из письма.</p>'
    . '<button class="btn primary" type="submit">Получить код на почту</button></form>';
page($title, $h);
