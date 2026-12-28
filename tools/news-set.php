<?php
/* Поменять отдельные поля одной новости на сервере, остальное не трогать
 * (проверка validate_content, копия в admin/private/backups, сборка content.js, журнал).
 *   php news-set.php <корень сайта> <id новости> <поля.json> */
declare(strict_types=1);
[$_, $root, $id, $file] = $argv + [null, null, null, null];
if (!$root || !$id || !$file) { fwrite(STDERR, "php news-set.php <корень сайта> <id> <поля.json>\n"); exit(1); }
$_SERVER['REMOTE_ADDR'] = $_SERVER['REMOTE_ADDR'] ?? 'ssh';
require $root . '/admin/lib.php';
require $root . '/admin/validate.php';
$set = json_decode((string)file_get_contents($file), true);
if (!is_array($set) || !$set || isset($set['id'])) { fwrite(STDERR, "Нужен JSON с полями, без id\n"); exit(1); }
$news = read_content('news');
$i = null;
foreach ($news as $k => $n) if (($n['id'] ?? '') === $id) $i = $k;
if ($i === null) { fwrite(STDERR, "Новости с id $id нет\n"); exit(1); }
$news[$i] = array_merge($news[$i], $set);
$news = validate_content('news', $news);
write_content('news', $news, 'ssh', 'изменена ' . $id . ': ' . implode(', ', array_keys($set)));
foreach ($news as $n) if ($n['id'] === $id) echo json_encode($n, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT), "\n";
