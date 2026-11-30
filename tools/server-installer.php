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
$dest = $root . '/v2';
$uploads = $root . '/wp-content/uploads';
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
        // Не индексировать v2 поисковиками, не показывать списки папок
        file_put_contents($dest . '/.htaccess', "Options -Indexes\n<IfModule mod_headers.c>\nHeader set X-Robots-Tag \"noindex, nofollow\"\n</IfModule>\n<IfModule mod_rewrite.c>\nRewriteEngine Off\n</IfModule>\n");
        // Закрытые данные админки — никому снаружи
        file_put_contents($dest . '/admin/private/.htaccess', "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
        // В папке загрузок PHP не исполняется
        file_put_contents($dest . '/media/.htaccess', "<FilesMatch \"\\.(php|phtml|phar|pl|py|cgi|sh)$\">\n<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n</FilesMatch>\n");
        out('.htaccess: noindex для v2, закрыт admin/private, запрещён PHP в media.');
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
        foreach ($list as $rel) {
            @mkdir(dirname($dest . '/media/' . $rel), 0755, true);
            fetch('https://raw.githubusercontent.com/ysbkr9n5dz-dev/AA-Primorye/main/tools/media/' . $rel, $dest . '/media/' . $rel);
            out('загружен: media/' . $rel . ' (' . round(filesize($dest . '/media/' . $rel) / 1024) . ' КБ)');
        }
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
