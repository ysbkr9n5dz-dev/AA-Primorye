<?php
/* Разовый перенос спикерских в закрытую папку (12.12.2026).
 * Запуск на сервере по SSH, из папки ВНЕ сайта:
 *   php speakers-migrate.php --dry   — только показать, что будет сделано
 *   php speakers-migrate.php         — перенести
 * Что делает: mp3 из открытых media/ и _wp_old/wp-content/uploads/ ПЕРЕНОСИТ (mv, без удаления)
 * в ~/wordpress_3/aa-speakers/files/, список — в ~/wordpress_3/aa-speakers/speakers.json,
 * в записях src становится «sp:<файл>». Прочие копии speaker_*.mp3 — в aa-speakers/moved/.
 * Потом пересобирает content/content.js (без отпечатка пароля).
 */
declare(strict_types=1);
if (PHP_SAPI !== 'cli') exit;
$dry = in_array('--dry', $argv, true);
$site = getenv('HOME') . '/wordpress_3/public_html';
require $site . '/admin/lib.php';
if (!defined('SPEAKERS_DIR')) exit("На сервере старый код админки: сначала выложите новую версию.\n");

$say = function (string $s) { echo $s, "\n"; };
$mv = function (string $from, string $to) use ($dry, $say) {
    $say(($dry ? '[проверка] ' : '') . 'mv ' . $from . ' → ' . $to);
    if ($dry) return true;
    if (!is_dir(dirname($to))) mkdir(dirname($to), 0750, true);
    return rename($from, $to);
};

$new = SPEAKERS_DIR . '/speakers.json';
$old = CONTENT_DIR . '/speakers.json';
$src = is_file($new) ? $new : $old;
$list = json_decode((string)@file_get_contents($src), true);
if (!is_array($list)) exit("Не прочитан список: $src\n");
$say('Список: ' . $src . ', записей: ' . count($list));
if (!$dry) { foreach ([SPEAKERS_DIR, SPEAKERS_FILES] as $d) if (!is_dir($d)) mkdir($d, 0750, true); @chmod(SPEAKERS_DIR, 0750); }

$wpUploads = $site . '/_wp_old/wp-content/uploads';
$moved = 0; $missing = []; $names = [];
foreach ($list as $i => $r) {
    $s = (string)($r['src'] ?? '');
    if (str_starts_with($s, 'sp:')) { $names[] = substr($s, 3); continue; }
    $cand = [];
    if (preg_match('#^https?://(?:www\.)?aa25\.ru/wp-content/uploads/(.+)$#i', $s, $m)) { $p = rawurldecode($m[1]); $cand = [$site . '/media/aa25/' . $p, $wpUploads . '/' . $p]; }
    elseif (preg_match('#^https?://(?:www\.)?aa25\.ru/(media/.+)$#i', $s, $m)) $cand = [$site . '/' . rawurldecode($m[1])];
    elseif (preg_match('#^media/#', $s)) $cand = [$site . '/' . rawurldecode($s)];   // в старых записях кириллица в пути закодирована (%D0%B0)
    else { $say('  оставлена внешняя ссылка: ' . ($r['id'] ?? '?') . ' ' . $s); continue; }
    $file = null;
    foreach ($cand as $c) if (!str_contains($c, '..') && is_file($c)) { $file = $c; break; }
    if (!$file) { $missing[] = ($r['id'] ?? '?') . ' ' . $s; continue; }
    $name = preg_replace('/[^A-Za-z0-9._-]+/', '-', basename($file));
    if (is_file(SPEAKERS_FILES . '/' . $name) || in_array($name, $names, true)) $name = preg_replace('/[^a-z0-9-]/', '', (string)$r['id']) . '-' . $name;
    if ($mv($file, SPEAKERS_FILES . '/' . $name)) { $list[$i]['src'] = 'sp:' . $name; $names[] = $name; $moved++; }
}

// Остальные копии: speaker_*.mp3 и копии файлов из списка в открытых папках
$sweep = 0;
foreach ([$site . '/media', $wpUploads] as $root) {
    if (!is_dir($root)) continue;
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS));
    $found = [];
    foreach ($it as $f) {
        $b = $f->getFilename();
        if (!$f->isFile() || !preg_match('/\.(mp3|m4a)$/i', $b)) continue;
        if (preg_match('/^speaker_/i', $b) || in_array($b, $names, true)) $found[] = $f->getPathname();
    }
    foreach ($found as $p) { if ($mv($p, SPEAKERS_DIR . '/moved/' . substr($p, strlen($site) + 1))) $sweep++; }
}

if (!$dry) {
    atomic_write($new, json_encode($list, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT) . "\n");
    @chmod($new, 0640);
}
if (is_file($old)) $mv($old, SPEAKERS_DIR . '/moved/content-speakers.json');   // открытый список больше не нужен
if (!$dry) { build_bundle(); log_event('перенос', 'спикерские в закрытую папку', "записей: $moved, прочих копий: $sweep"); }

$say("Итог: перенесено записей $moved, прочих копий $sweep, не найдено файлов " . count($missing) . ($dry ? ' (проверка, ничего не менялось)' : ''));
foreach ($missing as $m) $say('  НЕТ ФАЙЛА: ' . $m);
