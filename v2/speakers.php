<?php
/* Спикерские: проверка пароля и выдача записей. Пароль проверяет сервер, а не браузер.
 *   POST {"action":"unlock","password":"…"}  — вход, запоминается до закрытия браузера
 *   GET  ?list                                — список записей (только после входа)
 *   GET  ?f=<id записи>                        — сам mp3 с перемоткой (только после входа)
 * Список и mp3 лежат вне папки сайта (SPEAKERS_DIR), напрямую из интернета их не взять.
 */
declare(strict_types=1);
require __DIR__ . '/admin/lib.php';

header('X-Robots-Tag: noindex, nofollow');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
session_name('aa_sp');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax']);
session_start();
$unlocked = !empty($_SESSION['sp']);

function speakers_hash(): string {
    try { return (string)(read_content('settings')['speakersPasswordSha256'] ?? ''); } catch (Throwable $e) { return ''; }
}
function speakers_records(): array {
    try { $all = read_content('speakers'); } catch (Throwable $e) { return []; }
    return array_values(array_filter(is_array($all) ? $all : [], fn($r) => is_array($r) && empty($r['hidden'])));
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $in = json_decode((string)file_get_contents('php://input'), true) ?: [];
    if (($in['action'] ?? '') !== 'unlock') json_out(['error' => 'Неизвестное действие'], 400);
    $hash = speakers_hash();
    $ok = $hash !== '' && hash_equals($hash, hash('sha256', preg_replace('/\s+/u', '', (string)($in['password'] ?? ''))));
    if (!$ok) json_out(['error' => 'Неверный пароль. Попробуйте ещё раз.'], 403);
    session_regenerate_id(true);
    $_SESSION['sp'] = 1;
    json_out(['ok' => true]);
}

if (!$unlocked) {
    if (isset($_GET['f'])) { http_response_code(403); header('Content-Type: text/plain; charset=utf-8'); exit("Нужен пароль\n"); }
    json_out(['locked' => true], 403);
}
session_write_close(); // не держать сессию, пока идёт отдача mp3: плеер шлёт параллельные запросы

if (isset($_GET['list'])) {
    $out = [];
    foreach (speakers_records() as $r) {
        $src = (string)($r['src'] ?? '');
        if (str_starts_with($src, 'sp:')) $r['src'] = 'speakers.php?f=' . rawurlencode((string)$r['id']);
        elseif (!preg_match('#^https://#i', $src)) continue;
        $out[] = $r;
    }
    header('Cache-Control: private, no-store');
    json_out(['records' => $out]);
}

if (isset($_GET['f'])) {
    $id = (string)$_GET['f'];
    foreach (speakers_records() as $r) {
        if (($r['id'] ?? '') !== $id) continue;
        $file = speaker_file((string)($r['src'] ?? ''));
        if ($file) stream_file($file, audio_mime($file));
        break;
    }
    http_response_code(404); header('Content-Type: text/plain; charset=utf-8'); exit("Нет такой записи\n");
}

json_out(['error' => 'Неизвестный запрос'], 400);
