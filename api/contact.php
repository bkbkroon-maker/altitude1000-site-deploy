<?php // ALTITUDE1000 — api/contact.php — v0.15.2
// Contact form of the website, on the OVH web hosting (PHP 8.x).
//
//   POST ?a=send   a visitor sends a message (JSON) → kept in ../altitude1000-data/messages.json and e-mailed to
//                  contact_to (common.php, can be overridden in config.php). « Reply » in the e-mail goes to the visitor.
//
// Messages are kept 24 months, then deleted automatically (checked on every new message), as the privacy page says.
// Spam: hidden field, minimum time on the page, at most 2 links, at most 5 messages per hour per address.

declare(strict_types=1);
require __DIR__ . '/common.php';

const KEEP_DAYS = 730;   // 24 months

if (($_GET['a'] ?? '') !== 'send' || $_SERVER['REQUEST_METHOD'] !== 'POST') out(404, ['ok' => false, 'error' => 'unknown action']);

$in = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($in)) out(400, ['ok' => false, 'error' => 'bad request']);
if (!empty($in['website'])) out(200, ['ok' => true]);                       // silently ignore bots
if ((int) ($in['elapsed'] ?? 0) < 4000) out(400, ['ok' => false, 'error' => 'too fast']);

$text = trim(strip_tags((string) ($in['message'] ?? '')));
$text = mb_substr(preg_replace("/\n{3,}/", "\n\n", str_replace("\r", '', $text)) ?? '', 0, 4000);
if (preg_match_all('~https?://|www\.~i', $text) > 2) out(400, ['ok' => false, 'error' => 'links']);
$name = clean($in['name'] ?? '', 80);
$email = filter_var(trim((string) ($in['email'] ?? '')), FILTER_VALIDATE_EMAIL);
if ($name === '' || !$email || mb_strlen($text) < 5) out(400, ['ok' => false, 'error' => 'missing']);
if (!rate_ok($DATA, 'message', 5)) out(429, ['ok' => false, 'error' => 'later']);

$lang = in_array($in['page_lang'] ?? '', LANGS, true) ? $in['page_lang'] : 'fr';
$m = ['id' => bin2hex(random_bytes(6)), 'created' => gmdate('c'), 'page_lang' => $lang, 'page' => clean($in['page'] ?? '', 200),
      'name' => $name, 'organisation' => clean($in['organisation'] ?? '', 120), 'kind' => clean($in['kind'] ?? '', 80),
      'email' => $email, 'phone' => clean(preg_replace('/[^0-9+()\/.\s-]/', '', (string) ($in['phone'] ?? '')) ?? '', 30),
      'message' => $text];

$f = "$DATA/messages.json";
$cut = gmdate('c', time() - KEEP_DAYS * 86400);
$all = array_values(array_filter(load($f), fn($x) => is_array($x) && ($x['created'] ?? '') >= $cut));
$all[] = $m; save($f, $all);

$tel = preg_replace('/[^0-9+]/', '', $m['phone']) ?? '';
$subject = "Website message: {$name}" . ($m['organisation'] !== '' ? " — {$m['organisation']}" : '');
$sent = mail_fields($CFG, $CFG['contact_to'], $subject, "Message from " . parse_url($CFG['site'], PHP_URL_HOST) . " — press Reply to answer {$name}.", [
    ['Name', $name], ['Organisation', $m['organisation']], ['Type', $m['kind']],
    ['E-mail', $email, 'mailto:' . $email], ['Phone', $m['phone'], $tel !== '' ? 'tel:' . $tel : ''],
    ['Page language', strtoupper($lang)], ['Sent from', $m['page'] ?: '/', $CFG['site'] . ($m['page'] ?: '/')],
], $text, 'Message ' . $m['id'] . ' · kept 24 months on the server (altitude1000-data/messages.json)', $email);
out(200, ['ok' => true, 'mailed' => $sent]);
