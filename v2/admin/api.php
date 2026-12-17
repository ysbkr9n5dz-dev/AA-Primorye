<?php
/* API админки. Все действия — POST с JSON и заголовком X-CSRF. */
declare(strict_types=1);
require __DIR__ . '/lib.php';
require __DIR__ . '/validate.php';

security_headers();
start_session();

/* Прослушивание закрытой спикерской в админке: GET api.php?audio=<имя файла>, только для вошедшего редактора */
if ($_SERVER['REQUEST_METHOD'] === 'GET' && isset($_GET['audio'])) {
    $u = current_user();
    if (!$u || !isset(users()[$u])) { http_response_code(403); exit; }
    session_write_close();
    $f = speaker_file('sp:' . (string)$_GET['audio']);
    if (!$f) { http_response_code(404); exit; }
    stream_file($f, audio_mime($f));
}
/* Подписанная копия согласия: GET api.php?consent_doc=<id>, только для вошедшего редактора */
if ($_SERVER['REQUEST_METHOD'] === 'GET' && isset($_GET['consent_doc'])) {
    $u = current_user();
    if (!$u || !isset(users()[$u])) { http_response_code(403); exit; }
    $id = (string)$_GET['consent_doc'];
    $f = CONSENT_DIR . '/docs/' . $id . '.html';
    if (!consent_id_ok($id) || !is_file($f)) { http_response_code(404); exit('Нет такого документа'); }
    log_event($u, 'просмотр согласия', $id);
    header('Content-Type: text/html; charset=utf-8');
    header('Content-Disposition: ' . (isset($_GET['dl']) ? 'attachment' : 'inline') . '; filename="soglasie-' . $id . '.html"');
    header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'");
    header('Cache-Control: private, no-store');
    readfile($f);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_out(['error' => 'Только POST'], 405);
$isUpload = isset($_GET['upload']);
$in = $isUpload ? $_POST : (json_decode((string)file_get_contents('php://input'), true) ?: []);
$action = (string)($isUpload ? 'upload' : ($in['action'] ?? ''));

if ($action === 'login') {
    if (!hash_equals($_SESSION['csrf'], (string)($_SERVER['HTTP_X_CSRF'] ?? ''))) json_out(['error' => 'Обновите страницу и попробуйте снова.'], 403);
    [$ok, $msg] = try_login((string)($in['login'] ?? ''), (string)($in['password'] ?? ''));
    $ok ? json_out(['ok' => true, 'csrf' => $_SESSION['csrf']]) : json_out(['error' => $msg], 401);
}

$user = current_user();
if (!$user || !isset(users()[$user])) json_out(['error' => 'Войдите снова.', 'relogin' => true], 401);
if (!hash_equals($_SESSION['csrf'], (string)($_SERVER['HTTP_X_CSRF'] ?? ''))) json_out(['error' => 'Сессия устарела. Обновите страницу.'], 403);

try {
    switch ($action) {
        case 'me':
            json_out(['user' => $user, 'name' => user_display_name($user)]);

        case 'logout':
            log_event($user, 'выход', '');
            $_SESSION = [];
            session_regenerate_id(true);
            json_out(['ok' => true]);

        case 'load':
            $name = (string)($in['file'] ?? '');
            if (!in_array($name, EDITABLE, true)) throw new InvalidArgumentException('Неизвестный раздел.');
            $data = read_content($name);
            if ($name === 'settings') $data = ['speakersPasswordSet' => !empty($data['speakersPasswordSha256'])];
            json_out(['data' => $data, 'version' => version_of($name)]);

        case 'save':
            $name = (string)($in['file'] ?? '');
            if (!in_array($name, EDITABLE, true) || $name === 'settings') throw new InvalidArgumentException('Неизвестный раздел.');
            if (($in['version'] ?? '') !== version_of($name)) json_out(['error' => 'Этот раздел только что изменил другой редактор. Список обновлён — проверьте его правки и повторите своё действие.', 'conflict' => true], 409);
            $data = validate_content($name, $in['data'] ?? null);
            write_content($name, $data, $user, (string)($in['summary'] ?? ''));
            json_out(['ok' => true, 'version' => version_of($name), 'data' => $data]);

        case 'speakers-password':
            $p = trim((string)($in['password'] ?? ''));
            if (mb_strlen($p) < 4) throw new InvalidArgumentException('Пароль спикерских — не короче 4 символов.');
            write_content('settings', validate_settings(['speakersPasswordSha256' => hash('sha256', $p)]), $user, 'смена пароля спикерских');
            json_out(['ok' => true]);

        case 'my-password':
            $u = users();
            if (!password_verify((string)($in['old'] ?? ''), $u[$user]['hash'])) throw new InvalidArgumentException('Текущий пароль введён неверно.');
            check_password_strength((string)($in['new'] ?? ''));
            $u[$user]['hash'] = password_hash((string)$in['new'], PASSWORD_DEFAULT);
            save_users($u);
            log_event($user, 'смена своего пароля', '');
            json_out(['ok' => true]);

        case 'backups':
            $name = (string)($in['file'] ?? '');
            if (!in_array($name, EDITABLE, true)) throw new InvalidArgumentException('Неизвестный раздел.');
            json_out(['backups' => list_backups($name)]);

        case 'restore':
            $name = (string)($in['file'] ?? '');
            if (!in_array($name, EDITABLE, true)) throw new InvalidArgumentException('Неизвестный раздел.');
            restore_backup($name, (string)($in['id'] ?? ''), $user);
            json_out(['ok' => true, 'version' => version_of($name)]);

        case 'log':
            json_out(['log' => array_map(fn($e) => array_diff_key($e, ['ip' => 1]), array_slice(private_read('log', []), 0, 200))]);

        /* ---------- электронные согласия ---------- */
        case 'consents':
            $use = consent_usage();
            $out = []; $items = consent_read()['items'];
            foreach ($items as $id => $c) {
                $d = $c['data'] ?? [];
                $out[] = ['id' => $id, 'kind' => $c['kind'], 'state' => consent_state($c), 'label' => $c['label'] ?? '', 'group' => $c['group'] ?? '', 'email' => $c['email'] ?? '',
                    'created' => $c['created'] ?? '', 'createdBy' => $c['createdBy'] ?? '', 'inviteExpires' => $c['inviteExpires'] ?? '',
                    'signedAt' => $c['signedAt'] ?? '', 'expiresAt' => $c['expiresAt'] ?? '', 'revokedAt' => $c['revokedAt'] ?? '', 'revokeNote' => $c['revokeNote'] ?? '',
                    'fio' => $d['fio'] ?? '', 'siteName' => $d['siteName'] ?? '', 'phone' => !empty($d['phone']) ? phone_pretty($d['phone']) : '', 'signEmail' => $d['email'] ?? '',
                    'perms' => $d['perms'] ?? null, 'resources' => $d['resources'] ?? null, 'service' => $d['service'] ?? '',
                    'public' => ($pub = consent_public_phone($items, $id)) ? $pub['value'] . ($pub['person'] ? ', ' . $pub['person'] : '') : '',
                    'usedBy' => $use[$id] ?? [], 'doc' => is_file(CONSENT_DIR . '/docs/' . $id . '.html')];
            }
            usort($out, fn($a, $b) => strcmp($b['created'], $a['created']));
            json_out(['consents' => $out, 'strict' => !empty(consent_cfg()['strict']), 'operatorSet' => consent_operator_set()]);

        case 'consent-invite':
        case 'consent-relink':
            $label = mb_substr(trim((string)($in['label'] ?? '')), 0, 200);
            $email = trim((string)($in['email'] ?? ''));
            if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) throw new InvalidArgumentException('Проверьте адрес почты.');
            $token = consent_token();
            $res = consent_update(function (array &$st) use ($in, $action, $label, $email, $token, $user) {
                if ($action === 'consent-relink') {
                    $id = (string)($in['id'] ?? '');
                    $c = $st['items'][$id] ?? null;
                    if (!$c || !in_array(consent_state($c), ['invited', 'lapsed'], true)) throw new InvalidArgumentException('Новую ссылку можно сделать только для неподписанного приглашения.');
                } else {
                    if ($label === '') throw new InvalidArgumentException('Напишите, для кого приглашение (город, группа, служение).');
                    $kind = (string)($in['kind'] ?? 'p1');
                    if (!isset(CONSENT_KIND_RU[$kind])) throw new InvalidArgumentException('Выберите вид согласия.');
                    do { $id = 'c-' . bin2hex(random_bytes(5)); } while (isset($st['items'][$id]));
                    $c = ['id' => $id, 'kind' => $kind, 'label' => $label, 'group' => mb_substr(trim((string)($in['group'] ?? '')), 0, 120), 'email' => $email,
                        'created' => date('c'), 'createdBy' => $user, 'createdByName' => $user];
                }
                $c['status'] = 'invited';
                $c['tokenHash'] = consent_hash($token);
                $c['inviteExpires'] = date('c', time() + CONSENT_INVITE_DAYS * 86400);
                unset($c['pending']);
                if ($email !== '') $c['email'] = $email;
                $st['items'][$id] = $c;
                return $c;
            });
            $url = rtrim(consent_cfg()['site'], '/') . '/soglasie.php?t=' . $token;
            $sent = false;
            if (!empty($in['send']) && ($res['email'] ?? '') !== '') {
                send_mail($res['email'], 'Согласие контактного лица группы АА — ' . preg_replace('#^https?://#', '', consent_cfg()['site']),
                    "Здравствуйте!\n\nСлужащий АА Приморья (логин {$res['createdBy']}) просит вас заполнить и подписать согласие: {$res['label']}.\n\n"
                    . "Личная ссылка (действует " . CONSENT_INVITE_DAYS . " дней, никому её не пересылайте):\n$url\n\n"
                    . "Подпись ставится кодом, который придёт на вашу почту. Если вы не ждали этого письма, просто удалите его.\n");
                $sent = true;
            }
            log_event($user, $action === 'consent-relink' ? 'согласие: новая ссылка' : 'согласие: приглашение', $res['id'] . ' ' . $res['label'] . ($sent ? ' (отправлено на почту)' : ''));
            json_out(['ok' => true, 'id' => $res['id'], 'url' => $url, 'sent' => $sent, 'expires' => $res['inviteExpires']]);

        case 'consent-cancel':
            $id = (string)($in['id'] ?? '');
            consent_update(function (array &$st) use ($id) {
                $c = $st['items'][$id] ?? null;
                if (!$c || !in_array(consent_state($c), ['invited', 'lapsed'], true)) throw new InvalidArgumentException('Отменить можно только неподписанное приглашение.');
                $st['items'][$id]['status'] = 'cancelled';
                unset($st['items'][$id]['tokenHash'], $st['items'][$id]['pending']);
            });
            log_event($user, 'согласие: приглашение отменено', $id);
            json_out(['ok' => true]);

        case 'consent-delete':
            $id = (string)($in['id'] ?? '');
            $c = consent_delete($id);
            log_event($user, 'согласие удалено', $id . ' (' . (CONSENT_STATE_RU[consent_state($c)] ?? '') . ', создано ' . substr((string)($c['created'] ?? ''), 0, 10) . ($c['signedAt'] ?? '' ? ', подписано ' . substr((string)$c['signedAt'], 0, 10) : '') . ')');
            json_out(['ok' => true]);

        case 'consent-revoke':
            // отзыв по письменному требованию (письмо на почту ПДн, бумага служащему)
            $id = (string)($in['id'] ?? '');
            $note = mb_substr(trim((string)($in['note'] ?? '')), 0, 300);
            if ($note === '') throw new InvalidArgumentException('Напишите, откуда требование об отзыве (например: письмо на почту от 15.12.2026).');
            consent_revoke($id, 'служащий ' . $user . ': ' . $note);
            log_event($user, 'согласие отозвано', $id . ' — ' . $note);
            json_out(['ok' => true]);

        case 'upload':
            $kind = (string)($in['kind'] ?? '');
            $rule = UPLOAD_RULES[$kind] ?? null;
            $f = $_FILES['file'] ?? null;
            if (!$rule || !$f) throw new InvalidArgumentException('Файл не получен.');
            if ($f['error'] === UPLOAD_ERR_INI_SIZE || $f['error'] === UPLOAD_ERR_FORM_SIZE) throw new InvalidArgumentException('Файл больше, чем разрешает сервер (' . ini_get('upload_max_filesize') . '). Попросите администратора сервера увеличить upload_max_filesize и post_max_size.');
            if ($f['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) throw new InvalidArgumentException('Файл не загрузился, попробуйте ещё раз.');
            if ($f['size'] > $rule['max']) throw new InvalidArgumentException('Файл слишком большой: до ' . round($rule['max'] / 1048576) . ' МБ.');
            $ext = strtolower(pathinfo((string)$f['name'], PATHINFO_EXTENSION));
            $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']) ?: '';
            if (!in_array($ext, $rule['ext'], true) || !in_array($mime, $rule['mime'], true)) throw new InvalidArgumentException('Этот тип файла здесь не подходит: нужны ' . implode(', ', $rule['ext']) . '.');
            if ($kind === 'image' && !@getimagesize($f['tmp_name'])) throw new InvalidArgumentException('Файл не похож на изображение.');
            $sub = date('Y/m');
            $dir = $kind === 'speaker' ? SPEAKERS_FILES : MEDIA_DIR . '/' . $sub;
            if (!is_dir($dir) && !mkdir($dir, 0755, true)) throw new RuntimeException('Не удалось создать папку media. Проверьте права.');
            $base = preg_replace('/[^a-z0-9-]+/', '-', strtolower(translit(pathinfo((string)$f['name'], PATHINFO_FILENAME))));
            $name = trim(substr($base, 0, 50), '-') ?: 'file';
            $name .= '-' . bin2hex(random_bytes(3)) . '.' . ($ext === 'jpeg' ? 'jpg' : $ext);
            if (!move_uploaded_file($f['tmp_name'], $dir . '/' . $name)) throw new RuntimeException('Не удалось сохранить файл.');
            @chmod($dir . '/' . $name, 0644);
            $path = $kind === 'speaker' ? "sp:$name" : "media/$sub/$name";
            log_event($user, 'загрузка файла', $path);
            json_out(['ok' => true, 'path' => $path, 'size' => $f['size']]);
    }
    json_out(['error' => 'Неизвестное действие.'], 400);
} catch (Invalid $e) {
    json_out(['error' => $e->getMessage()], 422);
} catch (InvalidArgumentException $e) {
    json_out(['error' => $e->getMessage()], 422);
} catch (Throwable $e) {
    error_log('[aa-admin] ' . $e);
    json_out(['error' => 'Не удалось выполнить действие: ' . $e->getMessage()], 500);
}

function translit(string $s): string {
    $map = ['а'=>'a','б'=>'b','в'=>'v','г'=>'g','д'=>'d','е'=>'e','ё'=>'e','ж'=>'zh','з'=>'z','и'=>'i','й'=>'y','к'=>'k','л'=>'l','м'=>'m','н'=>'n','о'=>'o','п'=>'p','р'=>'r','с'=>'s','т'=>'t','у'=>'u','ф'=>'f','х'=>'h','ц'=>'ts','ч'=>'ch','ш'=>'sh','щ'=>'sch','ъ'=>'','ы'=>'y','ь'=>'','э'=>'e','ю'=>'yu','я'=>'ya'];
    return strtr(mb_strtolower($s), $map);
}
