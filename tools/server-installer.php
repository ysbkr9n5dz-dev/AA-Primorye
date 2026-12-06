<?php
/* Установщик сайта АА Приморья на хостинг (Timeweb, папка aa25.ru).
 * Кладётся в корень сайта под именем aa-installer-<ключ>.php и вызывается
 * с тем же ключом: ?k=<ключ>&a=<шаг>. После установки удаляет сам себя (a=done).
 * WordPress не трогает: только читает wp-content/uploads и пишет в папку v2/.
 */
declare(strict_types=1);
@set_time_limit(600);
@ini_set('memory_limit', '512M');
header('Content-Type: text/plain; charset=utf-8');
header('X-Robots-Tag: noindex');

$self = basename(__FILE__, '.php');
$key = substr($self, strlen('aa-installer-'));
if (strlen($key) < 16 || !hash_equals($key, (string)($_GET['k'] ?? ''))) { http_response_code(404); exit("Not found\n"); }

const REPO_ZIP = 'https://codeload.github.com/ysbkr9n5dz-dev/AA-Primorye/zip/refs/heads/main';
$root = __DIR__;                 // public_html сайта aa25.ru
$live = is_file($root . '/.aa-site');                       // сайт уже переехал в корень
$dest = $live ? $root : $root . '/v2';
$uploads = is_dir($root . '/wp-content/uploads') ? $root . '/wp-content/uploads' : $root . '/_wp_old/wp-content/uploads';
$backups = dirname($root) . '/backups';                     // вне public_html — снаружи недоступно
@ignore_user_abort(true);
const DENY = "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n";

/* .htaccess корня после переезда: зеркала → aa25.ru, старые адреса WordPress → разделы нового сайта */
function live_htaccess(): string {
    $r = ["Options -Indexes", "DirectoryIndex index.html index.php", "<IfModule mod_rewrite.c>", "RewriteEngine On",
        "RewriteCond %{HTTP_HOST} ^(www\\.)?aaprim\\.ru$ [NC,OR]", "RewriteCond %{HTTP_HOST} ^www\\.aa25\\.ru$ [NC]", "RewriteRule ^(.*)$ https://aa25.ru/$1 [R=301,L]",
        "RewriteRule ^_wp_old(/|$) - [F,L]", "RewriteRule ^\\.aa-site$ - [F,L]", "RewriteRule ^v2/?(.*)$ https://aa25.ru/$1 [R=301,L]",
        "RewriteRule ^(wp-admin|wp-login\\.php|xmlrpc\\.php|wp-json|wp-includes)(/|$) - [G,L]"];
    // книги АА временно не раздаём (готовим заявки на печатную литературу); дайджест журнала — можно
    $r[] = "RewriteRule ^library-files/(bigbook|steps|living)\\.pdf$ - [G,L]";
    // страницы для поисковиков (seo.php): города, группы, карта сайта
    $r[] = "RewriteRule ^sitemap\\.xml$ seo.php?sitemap=1 [L]";
    // города: короткий адрес /nakhodka/ (QR, 2ГИС, Яндекс); /aa-x/ и /cities/x/ — переадресация на него
    $c = "(vladivostok|artem|nakhodka|ussuriysk|dalnegorsk|bolshoy-kamen|kraskino)";
    $r[] = "RewriteRule ^(?:aa-|cities/)$c/?$ https://aa25.ru/$1/ [R=301,L]";
    $r[] = "RewriteRule ^$c$ https://aa25.ru/$1/ [R=301,L]";
    $r[] = "RewriteRule ^$c/$ seo.php?city=$1 [L,QSA]";
    $r[] = "RewriteRule ^cities$ https://aa25.ru/cities/ [R=301,L]";
    $r[] = "RewriteRule ^cities/$ seo.php?cities=1 [L,QSA]";
    $r[] = "RewriteRule ^gruppa/([a-z0-9-]+)$ https://aa25.ru/gruppa/$1/ [R=301,L]";
    $r[] = "RewriteRule ^gruppa/([a-z0-9-]+)/$ seo.php?group=$1 [L,QSA]";
    foreach (['12-09-2026' => 'n2678', '28102025-2' => 'n2512', '23092025-2' => 'n2413', '01072025-2' => 'n2475', '02092024-2' => 'n2461', '01092024-2' => 'n2447'] as $slug => $id)
        $r[] = "RewriteRule ^news/$slug/?$ https://aa25.ru/?news=$id [R=301,L]";
    foreach (['transformation' => 'preo', 'yourway' => 'path', 'ourdistrict' => 'nash', 'prim' => 'prim', 'funnyguys' => 'fun', 'secondary' => 'vtor', 'joy' => 'joy', 'briz' => 'briz', 'ussureshen' => 'resh', 'pier611' => 'pier', 'vostok' => 'vost'] as $slug => $id)
        $r[] = "RewriteRule ^$slug/?$ https://aa25.ru/gruppa/$id/ [R=301,L]";
    foreach (['news' => 'calendar', 'books' => 'library', 'speaker' => 'speakers', 'cont' => 'phones', 'info' => 'newcomer', 'podhod' => 'newcomer', 'closedgroup' => 'newcomer', 'opengroup' => 'newcomer', 'al-anon' => 'newcomer', 'group' => 'schedule', 'exit' => 'schedule', 'pier_olga' => 'schedule'] as $slug => $hash)
        $r[] = "RewriteRule ^$slug(/.*)?$ https://aa25.ru/#$hash [R=301,NE,L]";
    $r[] = "RewriteRule ^\\d{4}/\\d{2}/\\d{2}/ https://aa25.ru/#daily [R=301,NE,L]";
    $r[] = "RewriteRule ^(feed|category|tag|author|comments)(/|$) https://aa25.ru/ [R=301,L]";
    // город, добавленный позже в админке: /<город-латиницей>/ (после всех старых адресов WordPress)
    $r[] = "RewriteCond %{REQUEST_FILENAME} !-d";
    $r[] = "RewriteCond %{REQUEST_FILENAME} !-f";
    $r[] = "RewriteRule ^([a-z0-9-]+)/$ seo.php?city=$1 [L,QSA]";
    $r[] = "RewriteCond %{DOCUMENT_ROOT}/media/aa25/$1 -f";
    $r[] = "RewriteRule ^wp-content/uploads/(.*)$ https://aa25.ru/media/aa25/$1 [R=301,L]";
    $r[] = "</IfModule>";
    /* Страницу всегда сверять с сервером, иначе телефон показывает старую версию со старыми скриптами */
    $r[] = "<IfModule mod_headers.c>";
    $r[] = "<FilesMatch \"\\.(html|json)$\">";
    $r[] = "Header set Cache-Control \"no-cache\"";
    $r[] = "</FilesMatch>";
    $r[] = "</IfModule>";
    return implode("\n", $r) . "\n";
}
/* Закрыть архив WordPress: его .htaccess — в .htaccess.wp (для отката), вместо него запрет */
function lock_old(string $old): void {
    if (is_file("$old/.htaccess") && !is_file("$old/.htaccess.wp") && !str_contains((string)file_get_contents("$old/.htaccess"), 'Require all denied')) rename("$old/.htaccess", "$old/.htaccess.wp");
    file_put_contents("$old/.htaccess", DENY);
}
function wp_db(string $root): array {
    $cfg = (string)(@file_get_contents($root . '/wp-config.php') ?: @file_get_contents($root . '/_wp_old/wp-config.php') ?: @file_get_contents(dirname($root) . '/wp-config.php'));
    $c = [];
    foreach (['DB_NAME', 'DB_USER', 'DB_PASSWORD', 'DB_HOST'] as $k) { preg_match("/define\\(\\s*['\"]" . $k . "['\"]\\s*,\\s*['\"](.*?)['\"]\\s*\\)/", $cfg, $m); $c[$k] = $m[1] ?? ''; }
    if ($c['DB_NAME'] === '') throw new RuntimeException('Не найден wp-config.php');
    return $c;
}
$keep = ['content/', 'media/', 'admin/private/'];   // при обновлении не трогаем данные, файлы и пароли

function out(string $s): void { echo $s, "\n"; @ob_flush(); @flush(); }
function fetch(string $url, string $to): void {
    $fp = fopen($to, 'wb');
    if (function_exists('curl_init')) {
        $c = curl_init($url);
        curl_setopt_array($c, [CURLOPT_FILE => $fp, CURLOPT_FOLLOWLOCATION => true, CURLOPT_TIMEOUT => 300, CURLOPT_USERAGENT => 'aa-installer']);
        $ok = curl_exec($c); $code = curl_getinfo($c, CURLINFO_HTTP_CODE); curl_close($c); fclose($fp);
        if (!$ok || $code !== 200) throw new RuntimeException("Скачивание не удалось: HTTP $code");
        return;
    }
    $in = fopen($url, 'rb');
    if (!$in) throw new RuntimeException('Нет curl и allow_url_fopen');
    stream_copy_to_stream($in, $fp); fclose($in); fclose($fp);
}
function aa25_path(string $url): ?string {
    if (!preg_match('#^https?://(?:www\.)?aa25\.ru/wp-content/uploads/(.+)$#i', $url, $m)) return null;
    $p = rawurldecode($m[1]);
    return str_contains($p, '..') ? null : $p;
}

$a = (string)($_GET['a'] ?? 'info');
try {
    switch ($a) {
    case 'info':
        out('PHP ' . PHP_VERSION . ' / ' . php_sapi_name());
        foreach (['upload_max_filesize', 'post_max_size', 'memory_limit', 'max_execution_time', 'allow_url_fopen', 'file_uploads'] as $k) out("$k = " . ini_get($k));
        foreach (['curl', 'zip', 'fileinfo', 'mbstring', 'json', 'openssl'] as $e) out("ext $e: " . (extension_loaded($e) ? 'да' : 'НЕТ'));
        out('корень: ' . $root);
        out('свободно на диске: ' . round((float)@disk_free_space($root) / 1073741824, 1) . ' ГБ');
        out('v2 уже есть: ' . (is_dir($dest) ? 'да' : 'нет'));
        out('wp-content/uploads: ' . (is_dir($uploads) ? 'есть' : 'нет'));
        out('плагины WordPress: ' . implode(', ', array_map('basename', glob($root . '/wp-content/plugins/*', GLOB_ONLYDIR) ?: [])));
        out('--- .htaccess сайта (первые строки) ---');
        out(implode("\n", array_slice(@file($root . '/.htaccess', FILE_IGNORE_NEW_LINES) ?: ['(нет)'], 0, 40)));
        break;

    case 'deploy':
        $zip = sys_get_temp_dir() . '/aa-site-' . bin2hex(random_bytes(4)) . '.zip';
        out('Скачиваю сайт с GitHub…'); fetch(REPO_ZIP, $zip); out('Скачано: ' . round(filesize($zip) / 1048576, 1) . ' МБ');
        $z = new ZipArchive();
        if ($z->open($zip) !== true) throw new RuntimeException('Архив не открылся');
        $first = $z->getNameIndex(0); $prefix = substr($first, 0, strpos($first, '/') + 1) . 'v2/';
        $fresh = !is_dir($dest);
        $n = 0; $skipped = 0;
        for ($i = 0; $i < $z->numFiles; $i++) {
            $name = $z->getNameIndex($i);
            if (!str_starts_with($name, $prefix)) continue;
            $rel = substr($name, strlen($prefix));
            if ($rel === '' || str_contains($rel, '..')) continue;
            if (preg_match('#(^|/)(README\.md|cover-sources\.txt|readings-[a-z]+\.json)$#', $rel)) continue;   // служебные файлы на сайт не кладём
            $keepIt = false;
            foreach ($keep as $k) if (str_starts_with($rel, $k)) $keepIt = true;
            if (!$fresh && $keepIt && file_exists($dest . '/' . $rel)) { $skipped++; continue; }
            if (str_ends_with($name, '/')) { @mkdir($dest . '/' . $rel, 0755, true); continue; }
            @mkdir(dirname($dest . '/' . $rel), 0755, true);
            file_put_contents($dest . '/' . $rel, $z->getFromIndex($i));
            $n++;
        }
        $z->close(); @unlink($zip);
        foreach (['content', 'media', 'admin/private'] as $d) @mkdir($dest . '/' . $d, $d === 'admin/private' ? 0750 : 0755, true);
        // v2 (до переезда): не индексировать. Корень (после): перенаправления старых адресов
        file_put_contents($dest . '/.htaccess', $live ? live_htaccess() : "Options -Indexes\n<IfModule mod_headers.c>\nHeader set X-Robots-Tag \"noindex, nofollow\"\n</IfModule>\n<IfModule mod_rewrite.c>\nRewriteEngine Off\n</IfModule>\n");
        // Закрытые данные админки — никому снаружи
        file_put_contents($dest . '/admin/private/.htaccess', "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
        // В папке загрузок PHP не исполняется
        file_put_contents($dest . '/media/.htaccess', "<FilesMatch \"\\.(php|phtml|phar|pl|py|cgi|sh)$\">\n<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n</FilesMatch>\n");
        out($live ? '.htaccess корня: перенаправления старых адресов, закрыт admin/private, запрещён PHP в media.' : '.htaccess: noindex для v2, закрыт admin/private, запрещён PHP в media.');
        out("Записано файлов: $n" . ($skipped ? ", сохранены как были (данные/файлы/пароли): $skipped" : ''));
        out($fresh ? 'Первая установка.' : 'Обновление кода, данные не тронуты.');
        break;

    case 'media':
        // Файлы, на которые ссылаются данные и страницы сайта, переносим из wp-content/uploads в v2/media/aa25.
        $files = array_merge(glob($dest . '/content/*.json') ?: [], glob($dest . '/*.html') ?: [], glob($dest . '/library-files/*.html') ?: []);
        $urls = [];
        foreach ($files as $f) if (preg_match_all('#https?://(?:www\.)?aa25\.ru/wp-content/uploads/[^"\'\s<>)\\\\]+#i', (string)file_get_contents($f), $m)) foreach ($m[0] as $u) $urls[$u] = true;
        $ok = 0; $miss = [];
        foreach (array_keys($urls) as $u) {
            $p = aa25_path($u); if (!$p) continue;
            $src = $uploads . '/' . $p; $dst = $dest . '/media/aa25/' . $p;
            if (!is_file($src)) { $miss[] = $p; continue; }
            if (!is_file($dst)) { @mkdir(dirname($dst), 0755, true); if (!@link($src, $dst)) copy($src, $dst); }
            $ok++;
        }
        out("Ссылок на файлы aa25: " . count($urls) . ", перенесено: $ok, не найдено на диске: " . count($miss));
        foreach (array_slice($miss, 0, 20) as $p) out('  нет файла: ' . $p);
        // Переписываем ссылки на свои
        $changed = 0;
        foreach ($files as $f) {
            $t = (string)file_get_contents($f);
            $new = preg_replace_callback('#https?://(?:www\.)?aa25\.ru/wp-content/uploads/([^"\'\s<>)\\\\]+)#i', function ($m) use ($uploads) {
                $p = rawurldecode($m[1]);
                if (!is_file($uploads . '/' . $p)) return $m[0];
                $rel = 'media/aa25/' . implode('/', array_map('rawurlencode', explode('/', $p)));
                return $rel;
            }, $t);
            if ($new !== $t) { file_put_contents($f, $new); $changed++; }
        }
        out("Файлов, где ссылки заменены на свои: $changed");
        require $dest . '/admin/lib.php';
        build_bundle(); out('content.js пересобран.');
        break;

    case 'setupkey':
        $cfg = $dest . '/admin/private/config.php';
        $k = bin2hex(random_bytes(16));
        file_put_contents($cfg, "<?php return ['setup_key' => '$k'];\n");
        out('Ссылка для создания пользователей (откройте и задайте пароль сами):');
        out('https://' . ($_SERVER['HTTP_HOST'] ?? 'aa25.ru') . '/v2/admin/setup.php?key=' . $k);
        out('После создания пользователей ключ нужно удалить (шаг a=closesetup).');
        break;

    case 'closesetup':
        $cfg = $dest . '/admin/private/config.php';
        file_put_contents($cfg, "<?php return [];\n");
        out('Ключ настройки удалён. Создание пользователей через браузер закрыто.');
        break;

    case 'hidebooks':
        // Книги АА временно не раздаём: PDF уносим из папки сайта (nginx отдаёт .pdf мимо .htaccess)
        $arch = dirname($root) . '/aa-books-archive'; @mkdir($arch, 0750, true);
        foreach (['bigbook', 'steps', 'living'] as $b) {
            $f = $dest . '/library-files/' . $b . '.pdf';
            if (!is_file($f)) { out($b . '.pdf — на сайте уже нет'); continue; }
            out($b . '.pdf → ' . (@rename($f, $arch . '/' . $b . '.pdf') ? 'убран в ' . $arch : 'НЕ удалось убрать'));
        }
        break;
    case 'du':
        // Сколько места занимают папки в корне сайта
        $size = function ($p) use (&$size) { if (is_link($p)) return 0; if (is_file($p)) return filesize($p); $t = 0; foreach (@scandir($p) ?: [] as $f) if ($f !== '.' && $f !== '..') $t += $size($p . '/' . $f); return $t; };
        $rows = []; foreach (scandir($root) as $f) if ($f !== '.' && $f !== '..') $rows[$f] = $size($root . '/' . $f);
        arsort($rows); foreach ($rows as $f => $b) out(str_pad(round($b / 1048576, 1) . ' МБ', 12) . $f . (is_dir($root . '/' . $f) ? '/' : ''));
        out('Итого: ' . round(array_sum($rows) / 1048576) . ' МБ');
        break;

    case 'status':
        require $dest . '/admin/lib.php';
        out('Пользователи: ' . (implode(', ', array_keys(users())) ?: 'нет'));
        out('Ключ настройки: ' . (config()['setup_key'] !== '' ? 'включён' : 'выключен'));
        foreach (array_slice(private_read('log', []), 0, 10) as $r) out('журнал: ' . json_encode($r, JSON_UNESCAPED_UNICODE));
        break;

    case 'readings':
        define('AA_CRON_OK', true);
        if (!defined('STDERR')) define('STDERR', fopen('php://output', 'w'));
        require $dest . '/admin/cron.php';
        break;

    case 'tidy':
        // Убрать служебные файлы, которые на рабочем сайте не нужны
        foreach (['content/README.md', 'admin/README.md', 'library-files/cover-sources.txt', 'content/readings-december.json'] as $f) {
            if (is_file($dest . '/' . $f)) { unlink($dest . '/' . $f); out('удалён: ' . $f); }
        }
        out('Готово.');
        break;

    case 'pull':
        // Заменить один файл данных версией из репозитория (старая сохраняется в копиях админки)
        $f = (string)($_GET['f'] ?? '');
        if (!in_array($f, ['contacts', 'news', 'schedule', 'online', 'selftest', 'readings'], true)) throw new RuntimeException('Неизвестный файл');
        require $dest . '/admin/lib.php';
        $tmp = sys_get_temp_dir() . '/aa-' . $f . '.json';
        fetch('https://raw.githubusercontent.com/ysbkr9n5dz-dev/AA-Primorye/main/v2/content/' . $f . '.json', $tmp);
        $new = json_decode((string)file_get_contents($tmp), true); @unlink($tmp);
        if (!is_array($new)) throw new RuntimeException('Скачанный файл битый');
        write_content($f, $new, 'установщик', 'обновлено из репозитория');
        out("Обновлено: $f.json");
        break;

    case 'groupinfo':
        // Карточки групп: телефон, канал, фото, «как найти» — из tools/groups-info.json; ссылки на страницы aa25 убираются
        require $dest . '/admin/lib.php';
        $tmp = sys_get_temp_dir() . '/aa-groups-info.json';
        fetch('https://raw.githubusercontent.com/ysbkr9n5dz-dev/AA-Primorye/main/tools/groups-info.json', $tmp);
        $info = json_decode((string)file_get_contents($tmp), true); @unlink($tmp);
        if (!is_array($info)) throw new RuntimeException('Файл с данными групп битый');
        $d = read_content('schedule'); $n = 0;
        $only = array_filter(explode(',', (string)($_GET['only'] ?? '')));
        if ($only) $info['groups'] = array_intersect_key($info['groups'], array_flip($only));
        if ($only) $info['entrances'] = [];
        foreach ($d['groups'] as &$g) {
            $g += ['phone' => '', 'channel' => '', 'about' => [], 'photos' => []];
            foreach (($info['groups'][$g['id']] ?? []) as $k => $v) if (in_array($k, ['map', 'phone', 'channel', 'about', 'photos'], true)) { $g[$k] = $v; }
            if (isset($info['groups'][$g['id']])) $n++;
            if (!$only) $g['page'] = '';
        }
        unset($g);
        foreach ($d['addresses'] as &$a) if (isset($info['entrances'][$a['id']])) $a['entrance'] = $info['entrances'][$a['id']];
        unset($a);
        write_content('schedule', $d, 'установщик', 'карточки групп');
        out("Карточки групп обновлены: $n");
        break;

    case 'newsinfo':
        // Новости: полный текст, фото, файлы — вместо ссылок на страницы aa25 (по sourceId)
        require $dest . '/admin/lib.php';
        $tmp = sys_get_temp_dir() . '/aa-news-info.json';
        fetch('https://raw.githubusercontent.com/ysbkr9n5dz-dev/AA-Primorye/main/tools/news-info.json', $tmp);
        $info = json_decode((string)file_get_contents($tmp), true); @unlink($tmp);
        if (!is_array($info)) throw new RuntimeException('Файл с новостями битый');
        $d = read_content('news'); $n = 0;
        foreach ($d as &$e) {
            $k = (string)($e['sourceId'] ?? '');
            if ($k === '' && str_contains((string)($e['t'] ?? ''), 'Краскино')) $k = 'kraskino';
            if (isset($info[$k])) { foreach ($info[$k] as $f => $v) $e[$f] = $v; $n++; }
            if (str_contains((string)($e['u'] ?? ''), 'aa25.ru')) $e['u'] = '#calendar';
        }
        unset($e);
        write_content('news', $d, 'установщик', 'новости без ссылок на aa25');
        out("Новостей дополнено: $n");
        break;

    case 'fetchmedia':
        // Файлы, подготовленные в репозитории (tools/media/...), — в v2/media/...
        $list = ['news/sisters2025-blur.jpg'];
        $pm = json_decode((string)@file_get_contents('https://raw.githubusercontent.com/ysbkr9n5dz-dev/AA-Primorye/main/tools/groups-photomap.json'), true) ?: [];
        foreach ($pm as $new) $list[] = substr($new, strlen('media/'));
        foreach ($list as $rel) {
            @mkdir(dirname($dest . '/media/' . $rel), 0755, true);
            fetch('https://raw.githubusercontent.com/ysbkr9n5dz-dev/AA-Primorye/main/tools/media/' . $rel, $dest . '/media/' . $rel);
            out('загружен: media/' . $rel . ' (' . round(filesize($dest . '/media/' . $rel) / 1024) . ' КБ)');
        }
        break;

    case 'backup':
        // Резервная копия старого сайта: файлы WordPress (без v2 и без самого архива) + база данных + данные v2
        @mkdir($backups, 0700, true);
        $stamp = date('Ymd-Hi');
        // 1. База
        $c = wp_db($root);
        $db = @new mysqli($c['DB_HOST'], $c['DB_USER'], $c['DB_PASSWORD'], $c['DB_NAME']);
        if ($db->connect_errno) throw new RuntimeException('База не открылась: ' . $db->connect_error);
        $db->set_charset('utf8mb4');
        $sqlf = "$backups/aa25-db-$stamp.sql.gz"; $gz = gzopen($sqlf, 'wb6');
        gzwrite($gz, "-- База WordPress aa25.ru, " . date('c') . "\nSET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS=0;\n");
        $tables = $db->query('SHOW TABLES'); $nt = 0; $nr = 0;
        while ($t = $tables->fetch_row()) {
            $t = $t[0]; $nt++;
            $cr = $db->query("SHOW CREATE TABLE `$t`")->fetch_row();
            gzwrite($gz, "\nDROP TABLE IF EXISTS `$t`;\n" . $cr[1] . ";\n");
            $res = $db->query("SELECT * FROM `$t`", MYSQLI_USE_RESULT);
            while ($row = $res->fetch_row()) {
                $vals = array_map(fn($v) => $v === null ? 'NULL' : "'" . $db->real_escape_string((string)$v) . "'", $row);
                gzwrite($gz, "INSERT INTO `$t` VALUES (" . implode(',', $vals) . ");\n"); $nr++;
            }
            $res->free();
        }
        gzwrite($gz, "SET FOREIGN_KEY_CHECKS=1;\n"); gzclose($gz);
        out("База: $nt таблиц, $nr строк → " . basename($sqlf) . ' (' . round(filesize($sqlf) / 1048576, 1) . ' МБ)');
        // 2. Файлы WordPress
        $zf = "$backups/aa25-files-$stamp.zip"; $z = new ZipArchive();
        if ($z->open($zf, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) throw new RuntimeException('Не создать архив');
        $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::SELF_FIRST);
        $nf = 0; $sz = 0;
        foreach ($it as $f) {
            $rel = substr($f->getPathname(), strlen($root) + 1);
            if (preg_match('#^(v2|_wp_old)(/|$)#', $rel) || str_starts_with($rel, 'aa-installer-')) continue;
            if ($f->isDir()) { $z->addEmptyDir($rel); continue; }
            $z->addFile($f->getPathname(), $rel); $z->setCompressionName($rel, preg_match('/\.(mp3|m4a|jpe?g|png|gif|webp|zip|gz|pdf|mp4)$/i', $rel) ? ZipArchive::CM_STORE : ZipArchive::CM_DEFLATE);
            $nf++; $sz += $f->getSize();
        }
        $z->close();
        out("Файлы WordPress: $nf файлов, " . round($sz / 1073741824, 2) . ' ГБ → ' . basename($zf) . ' (' . round(filesize($zf) / 1073741824, 2) . ' ГБ)');
        // 3. Данные нового сайта (без медиа — оно в архиве WordPress и в v2/media)
        if (is_dir($dest . '/content')) {
            $df = "$backups/aa25-v2data-$stamp.zip"; $z = new ZipArchive(); $z->open($df, ZipArchive::CREATE | ZipArchive::OVERWRITE);
            foreach (['content', 'admin/private'] as $d) foreach (glob($dest . "/$d/*") ?: [] as $f) if (is_file($f)) $z->addFile($f, "$d/" . basename($f));
            $z->close(); out('Данные нового сайта → ' . basename($df) . ' (' . round(filesize($df) / 1024) . ' КБ)');
        }
        out('Готово. Список: a=backups');
        break;

    case 'backups':
        foreach (glob($backups . '/*') ?: [] as $f) out(basename($f) . "\t" . round(filesize($f) / 1048576, 1) . ' МБ');
        break;

    case 'download':
        $f = basename((string)($_GET['f'] ?? ''));
        $path = $backups . '/' . $f;
        if ($f === '' || !is_file($path)) { http_response_code(404); exit("Нет файла\n"); }
        while (ob_get_level()) ob_end_clean();
        header('Content-Type: application/octet-stream');
        header('Content-Disposition: attachment; filename="' . $f . '"');
        header('Content-Length: ' . filesize($path));
        readfile($path); exit;

    case 'golive':
        // Переезд: WordPress → закрытая папка _wp_old, сайт из v2 → корень. Откат: a=rollback
        if ($live) throw new RuntimeException('Сайт уже в корне');
        if (!glob($backups . '/aa25-db-*.sql.gz') || !glob($backups . '/aa25-files-*.zip')) throw new RuntimeException('Сначала резервная копия (a=backup)');
        if (!is_dir($root . '/v2/admin')) throw new RuntimeException('Нет папки v2');
        $old = $root . '/_wp_old'; @mkdir($old, 0750);
        $keepRoot = ['v2', '_wp_old', 'cgi-bin', '.well-known', basename(__FILE__)];
        $movedOld = [];
        foreach (scandir($root) as $e) {
            if ($e === '.' || $e === '..' || in_array($e, $keepRoot, true) || preg_match('/^yandex_[0-9a-f]+\.html$/', $e)) continue;
            if (!rename("$root/$e", "$old/$e")) throw new RuntimeException("Не перенести $e");
            $movedOld[] = $e;
        }
        file_put_contents("$old/.moved.json", json_encode($movedOld));
        $movedNew = [];
        foreach (scandir($root . '/v2') as $e) {
            if ($e === '.' || $e === '..') continue;
            if (file_exists("$root/$e")) throw new RuntimeException("В корне уже есть $e");
            rename("$root/v2/$e", "$root/$e"); $movedNew[] = $e;
        }
        @rmdir($root . '/v2');
        file_put_contents($root . '/.aa-site', json_encode($movedNew));
        file_put_contents($root . '/.htaccess', live_htaccess());
        lock_old($root . '/_wp_old');
        out('WordPress перенесён в закрытую папку _wp_old: ' . count($movedOld) . ' элементов.');
        out('Новый сайт в корне: ' . count($movedNew) . ' элементов. .htaccess с перенаправлениями записан.');
        break;

    case 'fixlive':
        if (!$live) throw new RuntimeException('Сайт ещё не в корне');
        file_put_contents($root . '/.htaccess', live_htaccess());
        lock_old($root . '/_wp_old');
        out('.htaccess корня обновлён, папка _wp_old закрыта.');
        break;

    case 'contactsclean':
        // После переезда: ссылки на самих себя (aa25.ru, зеркало aaprim.ru) из «Контактов» убрать
        require $dest . '/admin/lib.php';
        $d = read_content('contacts'); $before = count($d['links']);
        $d['links'] = array_values(array_filter($d['links'], fn($l) => !preg_match('#^https?://(www\.)?(aa25|aaprim)\.ru/#i', (string)($l['url'] ?? ''))));
        write_content('contacts', $d, 'установщик', 'убраны ссылки на сам сайт');
        out('Убрано ссылок: ' . ($before - count($d['links'])));
        break;

    case 'photomap':
        // Фото групп: тяжёлые оригиналы → облегчённые копии (media/groups/…)
        require $dest . '/admin/lib.php';
        $pm = json_decode((string)file_get_contents('https://raw.githubusercontent.com/ysbkr9n5dz-dev/AA-Primorye/main/tools/groups-photomap.json'), true) ?: [];
        $d = read_content('schedule'); $n = 0;
        foreach ($d['groups'] as &$g) foreach (($g['photos'] ?? []) as $i => $ph) if (isset($pm[$ph]) && is_file($dest . '/' . $pm[$ph])) { $g['photos'][$i] = $pm[$ph]; $n++; }
        unset($g);
        write_content('schedule', $d, 'установщик', 'облегчённые фото групп');
        out("Заменено фото: $n");
        break;

    case 'putmedia':
        // Загрузка файла новости (POST, поле f): &name=имя.mp3 → media/news/имя.mp3
        $name = (string)($_GET['name'] ?? '');
        if (!preg_match('/^[a-z0-9-]{3,80}\.(mp3|m4a|jpg|jpeg|png|webp|pdf)$/', $name)) throw new RuntimeException('Неверное имя файла');
        if (($_FILES['f']['error'] ?? 4) !== UPLOAD_ERR_OK) throw new RuntimeException('Файл не пришёл, код ' . ($_FILES['f']['error'] ?? '—'));
        @mkdir($dest . '/media/news', 0755, true);
        if (!move_uploaded_file($_FILES['f']['tmp_name'], $dest . '/media/news/' . $name)) throw new RuntimeException('Не удалось сохранить');
        out('Сохранён media/news/' . $name . ': ' . round(filesize($dest . '/media/news/' . $name) / 1048576, 1) . ' МБ');
        break;

    case 'patchnews':
        // Изменить поля существующих новостей из tools/news-patch.json: {"id": {"поле": "значение"}}
        require $dest . '/admin/lib.php';
        require_once $dest . '/admin/validate.php';
        $patch = json_decode((string)file_get_contents('https://raw.githubusercontent.com/ysbkr9n5dz-dev/AA-Primorye/main/tools/news-patch.json?' . time()), true) ?: [];
        $d = read_content('news'); $n = 0;
        foreach ($d as $i => $e) if (isset($patch[$e['id'] ?? ''])) { $d[$i] = array_merge($e, $patch[$e['id']]); $n++; }
        if ($n) write_content('news', validate_news($d), 'установщик', 'файлы к новостям');
        out("Изменено новостей: $n");
        break;

    case 'addnews':
        // Новые новости из tools/news-add.json (добавляются наверх, если такого id ещё нет)
        require $dest . '/admin/lib.php';
        $add = json_decode((string)file_get_contents('https://raw.githubusercontent.com/ysbkr9n5dz-dev/AA-Primorye/main/tools/news-add.json?' . time()), true) ?: [];
        $d = read_content('news'); $ids = array_column($d, 'id'); $n = 0;
        foreach (array_reverse($add) as $e) if (!in_array($e['id'] ?? '', $ids, true)) { array_unshift($d, $e); $n++; }
        // та же проверка, что в админке: считает дни события для календаря
        require_once $dest . '/admin/validate.php';
        $d = validate_news($d);
        write_content('news', $d, 'установщик', $n ? 'новая новость' : 'пересчёт дат событий');
        out("Добавлено новостей: $n; даты событий пересчитаны");
        break;

    case 'addonline':
        // Онлайн-группы из tools/online-add.json (добавляются, если такого id ещё нет); убрать старый кэш ДОРИ
        require $dest . '/admin/lib.php';
        require_once $dest . '/admin/validate.php';
        $add = json_decode((string)file_get_contents('https://raw.githubusercontent.com/ysbkr9n5dz-dev/AA-Primorye/main/tools/online-add.json?' . time()), true) ?: [];
        $d = read_content('online'); $ids = array_column($d, 'id'); $n = 0;
        foreach ($add as $o) if (!in_array($o['id'] ?? '', $ids, true)) { $d[] = $o; $n++; }
        if ($n) write_content('online', validate_online($d), 'установщик', 'онлайн-группы ДОРИ');
        foreach (['/dori.php', '/content/.dori-cache.json', '/assets/scripts/dori.js'] as $f) if (is_file($dest . $f)) @unlink($dest . $f);
        out("Добавлено онлайн-групп: $n");
        break;

    case 'orderlinks':
        // Порядок «Полезных ссылок»: &order=site1.ru,site2.ru,... (остальные — в конце, в прежнем порядке)
        require $dest . '/admin/lib.php';
        $order = array_values(array_filter(array_map('trim', explode(',', strtolower((string)($_GET['order'] ?? ''))))));
        $host = fn($u) => preg_replace('~^www\.~', '', strtolower((string)parse_url((string)$u, PHP_URL_HOST)));
        $d = read_content('contacts'); $links = $d['links'];
        $rank = function ($l) use ($order, $host) { $i = array_search($host($l['url']), $order, true); return $i === false ? 99 : $i; };
        $idx = array_keys($links);
        usort($idx, fn($a, $b) => [$rank($links[$a]), $a] <=> [$rank($links[$b]), $b]);
        $d['links'] = array_map(fn($i) => $links[$i], $idx);
        write_content('contacts', $d, 'установщик', 'порядок полезных ссылок');
        out('Порядок: ' . implode(' → ', array_map(fn($l) => $host($l['url']), $d['links'])));
        break;

    case 'synclinks':
        // Добавить в «Полезные ссылки» те ссылки из репозитория, которых на сервере ещё нет
        require $dest . '/admin/lib.php';
        $src = json_decode((string)file_get_contents('https://raw.githubusercontent.com/ysbkr9n5dz-dev/AA-Primorye/main/v2/content/contacts.json?' . time()), true) ?: [];
        $d = read_content('contacts'); $have = array_map(fn($l) => rtrim((string)$l['url'], '/'), $d['links']); $n = 0;
        foreach ($src['links'] ?? [] as $l) if (!in_array(rtrim((string)$l['url'], '/'), $have, true)) { $d['links'][] = $l; $n++; }
        if ($n) write_content('contacts', $d, 'установщик', 'новые полезные ссылки');
        out("Добавлено ссылок: $n");
        break;

    case 'droplink':
        // Убрать из «Полезных ссылок» ссылку на сайт: &host=example.ru
        require $dest . '/admin/lib.php';
        $host = strtolower(trim((string)($_GET['host'] ?? '')));
        if (!preg_match('/^[a-z0-9.-]+\.[a-z]{2,}$/', $host)) throw new RuntimeException('Укажите host=сайт.ru');
        $d = read_content('contacts'); $before = count($d['links']);
        $d['links'] = array_values(array_filter($d['links'], fn($l) => strtolower((string)parse_url((string)($l['url'] ?? ''), PHP_URL_HOST)) !== $host && strtolower((string)parse_url((string)($l['url'] ?? ''), PHP_URL_HOST)) !== 'www.' . $host));
        if (count($d['links']) !== $before) write_content('contacts', $d, 'установщик', 'убрана ссылка ' . $host);
        out('Убрано ссылок: ' . ($before - count($d['links'])));
        break;

    case 'alanon':
        // Раздел «Близким»: группы и телефоны Ал-Анон добавить в контакты, если их там ещё нет
        require $dest . '/admin/lib.php';
        $src = json_decode((string)file_get_contents('https://raw.githubusercontent.com/ysbkr9n5dz-dev/AA-Primorye/main/v2/content/contacts.json'), true) ?: [];
        $d = read_content('contacts'); $done = [];
        foreach (['alanon', 'alanonPhones'] as $k) if (empty($d[$k]) && !empty($src[$k])) { $d[$k] = $src[$k]; $done[] = $k . ': ' . count($src[$k]); }
        if ($done) write_content('contacts', $d, 'установщик', 'раздел «Близким»: Ал-Анон');
        out($done ? 'Добавлено — ' . implode(', ', $done) : 'Уже есть, ничего не менял');
        break;

    case 'rollback':
        if (!$live) throw new RuntimeException('Сайт не в корне — откатывать нечего');
        $new = json_decode((string)file_get_contents($root . '/.aa-site'), true) ?: [];
        @mkdir($root . '/v2', 0755);
        foreach ($new as $e) if (file_exists("$root/$e")) rename("$root/$e", "$root/v2/$e");
        $old = $root . '/_wp_old';
        if (is_file("$old/.htaccess.wp")) { @unlink("$old/.htaccess"); rename("$old/.htaccess.wp", "$old/.htaccess"); }
        foreach (json_decode((string)@file_get_contents("$old/.moved.json"), true) ?: [] as $e) if (file_exists("$old/$e") && !file_exists("$root/$e")) rename("$old/$e", "$root/$e");
        @unlink($root . '/.aa-site');
        out('Откат выполнен: WordPress снова в корне, новый сайт в v2.');
        break;

    case 'update':
        // Обновить сам установщик из репозитория
        $tmp = __FILE__ . '.new';
        fetch('https://raw.githubusercontent.com/ysbkr9n5dz-dev/AA-Primorye/main/tools/server-installer.php', $tmp);
        $c = (string)file_get_contents($tmp); @unlink($tmp);
        if (!str_starts_with($c, '<?php') || strlen($c) < 2000) throw new RuntimeException('Скачанный установщик не похож на настоящий');
        file_put_contents(__FILE__, $c);
        out('Установщик обновлён.');
        break;

    case 'done':
        out('Установщик удалён.');
        @unlink(__FILE__);
        break;

    default:
        out('Неизвестный шаг');
    }
} catch (Throwable $e) {
    http_response_code(500);
    out('ОШИБКА: ' . $e->getMessage());
}
