<?php // ALTITUDE1000 — api/common.php — v0.18.1
// Shared helpers for api/contact.php: settings, data folder, rate limit, mail. Does nothing when opened on its own.
//
// Data lives OUTSIDE the website folder, in ../altitude1000-data/ next to altitude1000/, so a deploy never touches it.
// The recipient and sender come from api/site.php, written by build.py from src/data/shared.json → site.
// They can still be overridden in ../altitude1000-data/config.php (never in GitHub), e.g.
//   <?php return ['contact_to' => 'aqua@altitude1000.com'];

declare(strict_types=1);
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); exit; }   // only to be included
header('X-Content-Type-Options: nosniff');

$DATA = dirname($_SERVER['DOCUMENT_ROOT'] ?? __DIR__ . '/..') . '/altitude1000-data';
if (!is_dir($DATA)) { @mkdir($DATA, 0700, true); }

$CFG = ['contact_to' => 'aqua@altitude1000.com', 'from' => 'noreply@altitude1000.com', 'site' => 'https://altitude1000.com'];
if (is_file(__DIR__ . '/site.php')) { $CFG = array_merge($CFG, (array) include __DIR__ . '/site.php'); }   // this build's address (build.py)
if (is_file("$DATA/config.php")) { $CFG = array_merge($CFG, (array) include "$DATA/config.php"); }

const LANGS = ['fr', 'ca', 'es', 'en'];   // keep in step with src/data/shared.json → langs

function secret(string $dir): string {
    $f = "$dir/secret.txt";
    if (!is_file($f)) { file_put_contents($f, bin2hex(random_bytes(32)), LOCK_EX); @chmod($f, 0600); }
    return trim((string) file_get_contents($f));
}
function load(string $f): array {
    if (!is_file($f)) return [];
    $d = json_decode((string) file_get_contents($f), true);
    return is_array($d) ? $d : [];
}
function save(string $f, array $d): void {
    $tmp = "$f.tmp";
    file_put_contents($tmp, json_encode($d, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
    rename($tmp, $f);
}
function out(int $code, array $body): never {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}
function clean(mixed $v, int $max): string {
    $s = trim(preg_replace('/\s+/u', ' ', (string) $v) ?? '');
    return mb_substr(strip_tags($s), 0, $max);
}
function h(string $s): string { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); }

// at most $max requests per hour per address and kind (only a salted hash of the address is kept, for one hour)
function rate_ok(string $dir, string $kind, int $max): bool {
    $rl = load("$dir/ratelimit.json"); $now = time();
    $key = $kind . ':' . hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . secret($dir));
    $rl = array_filter($rl, fn($t) => is_array($t) && $t && max($t) > $now - 3600);
    $rl[$key] = array_values(array_filter($rl[$key] ?? [], fn($t) => $t > $now - 3600));
    if (count($rl[$key]) >= $max) return false;
    $rl[$key][] = $now; save("$dir/ratelimit.json", $rl);
    return true;
}

// HTML notification (one row per field) with a plain-text copy. $fields: list of [label, value, link?].
function mail_fields(array $cfg, string $to, string $subject, string $intro, array $fields, string $text, string $foot, string $replyTo): bool {
    $plain = $intro . "\n\n"; $rows = '';
    foreach ($fields as $f) {
        [$label, $value] = [$f[0], (string) ($f[1] ?? '')]; $link = $f[2] ?? '';
        $plain .= $label . ': ' . ($value !== '' ? $value : '—') . "\n";
        $v = $value !== '' ? h($value) : '<span style="color:#8a9ba0">—</span>';
        if ($link !== '' && $value !== '') $v = '<a href="' . h($link) . '" style="color:#0f4c5c">' . $v . '</a>';
        $rows .= '<tr><td style="padding:5px 14px 5px 0;color:#546a71;white-space:nowrap;vertical-align:top">' . h($label)
               . '</td><td style="padding:5px 0;vertical-align:top">' . $v . '</td></tr>';
    }
    $plain .= "\n" . $text . "\n\n" . $foot . "\n";
    $html = '<!DOCTYPE html><html><body style="margin:0;padding:18px;background:#e7f0f2;font:15px/1.5 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#17262c">'
          . '<div style="max-width:640px;margin:0 auto;background:#fff;border:1px solid #c9dde2;border-left:4px solid #e2762a;padding:18px 22px">'
          . '<p style="margin:0 0 14px">' . h($intro) . '</p><table role="presentation" style="border-collapse:collapse;font-size:15px">' . $rows . '</table>'
          . '<div style="margin-top:16px;padding:12px 14px;background:#f4f8f9;border:1px solid #c9dde2;white-space:pre-wrap">' . h($text) . '</div>'
          . '<p style="margin:16px 0 0;font-size:12px;color:#7a8c91">' . h($foot) . '</p></div></body></html>';
    $b = 'a1k' . bin2hex(random_bytes(8));
    $hdr = "From: ALTITUDE1000 website <{$cfg['from']}>\r\nReply-To: $replyTo\r\nMIME-Version: 1.0\r\nContent-Type: multipart/alternative; boundary=\"$b\"";
    $body = "--$b\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($plain))
          . "--$b\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($html)) . "--$b--\r\n";
    return @mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, $hdr, '-f' . $cfg['from']);
}
