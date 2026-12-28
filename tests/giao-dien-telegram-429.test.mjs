/* ============================================================================
 *  4.29.0 — GIAO DIỆN PHẦN TELEGRAM: ba bước nối, nút gửi và đặt lịch dưới kết quả, biểu mẫu Bộ săn theo từng loại
 *
 *  Bấm thật trong trình duyệt ở tools/test/telegram.mjs (Chrome) và kịch bản cuối của tools/test/safari-app.mjs (nhân Safari). Bài này khoá những điều sai là
 *  không ai thấy ngay: ô đáng lẽ ẩn vẫn hiện, trang gửi một lệnh không ai nhận, đường dẫn đưa người dùng tới chỗ đang bị chặn.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DEFAULT_SETTINGS } from '../GiaoSuCuiBap/lib/core.js';
import { HUNT_KINDS, FOLLOW_HUNT_ID } from '../GiaoSuCuiBap/lib/hunts.js';
import { buildHomeSummary } from '../GiaoSuCuiBap/lib/home-summary.js';
import { huntMessages, tellsWhat } from '../GiaoSuCuiBap/lib/telegram-cards.js';
import { botUrl, readLink, readChatId, pairText } from '../GiaoSuCuiBap/lib/telegram-link.js';
import { plainText } from '../GiaoSuCuiBap/lib/telegram-cards.js';

const file = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n'), read = (name) => file(`GiaoSuCuiBap/${name}`);
const pages = fs.readdirSync(new URL('../GiaoSuCuiBap/', import.meta.url)).filter((name) => name.endsWith('.html'));

test('có thuộc tính hidden là ẩn, ở mọi trang: nút, nhãn, ô lưới tự đặt display cũng không hiện lại được', () => {
  assert.match(read('app.css'), /\.hidden,\[hidden\]\{display:none!important\}/);
  // popup.html là cửa sổ nhỏ có kiểu riêng, không có ô nào ẩn bằng thuộc tính này.
  for (const name of pages) if (name === 'popup.html') assert.doesNotMatch(read(name), /<[a-z][^>]*\shidden[\s>]/); else assert.match(read(name), /<link rel="stylesheet" href="app\.css">/, name);
});

test('Cấu hình: ba bước nối, mã bí mật không hiện ra; nhận câu hỏi mặc định tắt; đường dẫn mở thẳng ứng dụng Telegram, không đi qua trang web đang bị chặn', () => {
  const html = read('options.html'), js = read('options.js');
  for (const id of ['telegram', 'tg-steps', 'telegramBotToken', 'tg-connect', 'tg-open', 'tg-again', 'tg-more', 'tgMsg', 'telegramChatId', 'telegramTest', 'telegramDetect', 'tg-check', 'tg-outbox', 'telegramEnabled', 'telegramFollowNews', 'telegramListen', 'listen-state', 'telegramMorningBulletin', 'telegramDailySummary', 'telegramBackupDaily', 'telegramGroupChatId'])
    assert.equal(html.split(`id="${id}"`).length - 1, 1, id);
  assert.equal((html.match(/<ol id="tg-steps"[\s\S]*?<\/ol>/)[0].match(/<li>/g) || []).length, 3); assert.match(html, /id="telegramBotToken" type="password" autocomplete="off" enterkeyhint="go"/); assert.match(js, /\$\('telegramBotToken'\)\.addEventListener\('keydown'[^\n]*event\.key === 'Enter'[^\n]*\$\('tg-connect'\)\.click\(\)/, 'Enter ở ô token là nối, không phải lưu cả trang');
  assert.deepEqual([DEFAULT_SETTINGS.telegramListen, DEFAULT_SETTINGS.telegramFollowNews, DEFAULT_SETTINGS.telegramEnabled], [false, true, false]);
  for (const text of [html, js, read('discover.js'), read('hunts.html')]) assert.doesNotMatch(text, /(?:t|telegram)\.me\//, 'nhà mạng chặn cả trang t.me: phải mở bằng tg://');
  assert.match(html, /href="tg:\/\/resolve\?domain=BotFather"/); assert.match(js, /tg:\/\/resolve\?domain=\$\{encodeURIComponent\(who\.username\)\}/); assert.match(html, /Nhà mạng trong nước chặn Telegram/);
  assert.match(html, /<div class="tg-token">[\s\S]*?<\/div><p class="small">Đã nối ở một máy khác\? Ở máy đó bấm <b>Nối thêm máy khác<\/b>/, 'người đã nối ở máy tính phải thấy lối tắt ngay chỗ dán');
  // Thử đường truyền là việc đầu tiên: nút nằm trước ba bước, không giấu trong mục gập; câu trả lời hiện ngay dưới chỗ vừa bấm, khuất thì cuộn tới.
  assert.ok(html.indexOf('id="tg-check"') < html.indexOf('id="tg-steps"') && html.indexOf('id="tg-why"') < html.indexOf('id="tg-check"')); assert.doesNotMatch(html.match(/<details id="telegramHelp"[\s\S]*?<\/details>/)[0], /tg-check/);
  for (const near of ['tg-tools', 'tg-steps', 'telegramTest', 'telegramDetect', 'tg-outbox']) assert.ok(js.includes(`tgNear('${near}')`), near); const finish = js.match(/async function finishConnect\([\s\S]*?\n\}/)[0]; assert.ok(finish.indexOf('await loadTelegramState()') > 0 && finish.indexOf('await loadTelegramState()') < finish.indexOf('Xong. Đã gửi'), 'ba bước thu lại rồi mới báo "Xong", không thì câu báo trôi khỏi màn hình');
  assert.match(file('safari/src/50-ui.js'), /\^\(\?:blob\|data\|mailto\|tel\|tg\):/, 'bản Safari để hệ điều hành mở ứng dụng'); assert.match(file('ios-app/CuiBap/ShellViewController.swift'), /tg/);
});

test('nối bot: chỉ nối thẳng khi START mang đúng mã của lần nối này; còn lại phải hỏi, kể cả khi chỉ có một người', () => {
  const js = read('options.js'); assert.match(js, /crypto\.getRandomValues/); assert.match(js, /&start=\$\{code\}/); assert.match(js, /const me = found\?\.chats\?\.find\(\(chat\) => chat\.start === code\)/);
  assert.equal((js.match(/finishConnect\(token, /g) || []).length, 5, 'định nghĩa, START đúng mã, người dùng bấm chọn tên, dòng mã từ máy đã nối, và tự dán Chat ID'); assert.match(js, /Đúng là bạn thì bấm vào tên để nhận tin ở đó/);
  // Người lạ bấm trước thì chỉ hiện thành một lựa chọn, vòng chờ không được dừng: người thật có khi chưa kịp bấm.
  const loop = js.match(/for \(let late = false; waitingFor === mine && !late;\)[\s\S]*?\n  \}/)[0]; assert.match(loop, /late = Date\.now\(\) - mine > 180_000;\n\s+const found = /, 'quá giờ thì vẫn hỏi thêm một lần rồi mới thôi');
  assert.match(js, /if \(!linked\) void msg\('UPDATE_SETTINGS', \{ telegramBotToken: token \}\)/, 'token ghi ngay, trừ khi đang nối bot khác'); assert.match(loop, /if \(found\?\.ok\) \{ if \(seen !== offered\) \{ offered = seen; offerChats\(token, found\.chats, intro\); \} \} else/);
});

test('trang Cấu hình: gạt công tắc ở mục Telegram thì nút lưu hiện ngay đó; nút lưu nào được bấm thì trả lời tại chỗ', () => {
  const js = read('options.js'), html = read('options.html'); assert.match(js, /\$\('telegram'\)\.addEventListener\('change'[\s\S]{0,120}closest\('\.option-row'\)/); assert.match(js, /Chưa lưu\. <button class="btn sm" type="submit">Lưu cấu hình<\/button>/);
  assert.match(js, /const pressed = e\.submitter;/); assert.match(js, /answerSaved\(pressed\);\n\s+\$\('saved'\)\.textContent='Đã lưu/, 'chỉ trả lời "Đã lưu" sau khi ghi được');
  const labels = [...html.matchAll(/<button[^>]*type="submit"[^>]*>([^<]+)</g)].map((one) => one[1]); assert.ok(labels.length >= 3); assert.deepEqual([...new Set(labels)], ['Lưu cấu hình'], 'nút trả lời xong thì trở lại đúng chữ này');
});

test('trang khác dẫn tới mục Telegram: giữ đúng mục trong lúc trang còn nở, chạm tay là thôi', () => {
  const js = read('options.js'), part = js.slice(js.indexOf("if (location.hash === '#telegram')")); assert.match(part, /new ResizeObserver\(/); assert.match(part, /watch\.observe\(document\.querySelector\('main'\)\); setTimeout\(stop, 5000\);/); for (const kind of ['pointerdown', 'touchstart', 'wheel', 'keydown']) assert.ok(part.includes(`'${kind}'`), kind);
  assert.match(read('options.html'), /<main[\s>]/);
});

test('dò Chat ID: tên nhóm thì điền vào ô nhóm, tên người thì điền vào ô chat riêng', () => {
  const js = read('options.js'), body = js.match(/function fillChat\([\s\S]*?\n\}/)[0]; assert.equal((js.match(/fillChat\(/g) || []).length, 3);
  const run = (own, chat) => { const box = { telegramChatId: { value: own }, telegramGroupChatId: { value: '' } }, said = []; Function('$', 'tgSay', 'esc', `${body}; fillChat(${JSON.stringify(chat)});`)((id) => box[id], (html) => said.push(html), String); return [box.telegramChatId.value, box.telegramGroupChatId.value, /type="submit"/.test(said[0])]; };
  assert.deepEqual(run('555666777', { id: '-1001', name: 'Phòng đấu thầu' }), ['555666777', '-1001', true]); assert.deepEqual(run('', { id: '-1001', name: 'Phòng đấu thầu' }), ['-1001', '', false], 'chưa có chat riêng thì nhóm là nơi nhận chính'); assert.deepEqual(run('1', { id: '555666777', name: 'Tôi' }), ['555666777', '', false]);
});

test('dán vào ô token: riêng mã, cả tin của BotFather (kể cả khi mất dấu xuống dòng), hoặc dòng "token#Chat ID" từ máy đã nối', () => {
  const token = '7123456789:AAHb2c_d-E5f6G7h8I9j0K1l2M3n4O5p6Q7', tin = `Done! Congratulations on your new bot. You will find it at t.me/ThauGiaBot. You can now add a description.\n\nUse this token to access the HTTP API:\n${token}\nKeep your token secure and store it safely, it can be used by anyone to control your bot.\n\nFor a description of the Bot API, see this page: https://core.telegram.org/bots/api`;
  for (const text of [token, `  ${token}  `, `"${token}"`]) assert.deepEqual(readLink(text), { token, chatId: '', username: '' }, text);
  assert.deepEqual(readLink(tin), { token, chatId: '', username: 'ThauGiaBot' }); assert.equal(readLink(tin.replace(/\n/g, '')).token, token, 'ô một dòng bỏ hết dấu xuống dòng');
  assert.deepEqual(readLink(`${token}#555666777`), { token, chatId: '555666777', username: '' }); assert.deepEqual(readLink(plainText(pairText({ token, chatId: '555666777' }))), { token, chatId: '555666777', username: '' }, 'chép cả tin của bot cũng được');
  for (const text of ['', 'xin chào', '12345:ngan', 'Bot 7123456789 vừa tạo']) assert.equal(readLink(text).token, '', text);
});

test('dán Chat ID: riêng con số, hoặc cả đoạn chữ Telegram hiện ra ở tab mới', () => {
  const page = '{"ok":true,"result":[{"update_id":123456789,"message":{"message_id":3,"from":{"id":555666777,"is_bot":false,"first_name":"A"},"chat":{"id":555666777,"first_name":"A","type":"private"},"date":1766714400,"text":"/start"}}]}';
  for (const text of ['555666777', ' 555666777 ', '555666777,', page, '"chat":{"id":555666777,"first_name"', '{"id":555666777']) assert.equal(readChatId(text), '555666777', text); assert.equal(readChatId('"chat":{"id":-1001234567890,"title"'), '-1001234567890');
  for (const text of ['', '{"ok":true,"result":[]}', 'chưa có gì', '12']) assert.equal(readChatId(text), '', text);
});

test('địa chỉ lệnh Telegram viết đúng như tài liệu: dấu hai chấm trong token để nguyên, ký tự lạ thì mã hoá', () => {
  assert.equal(botUrl(' 123:AB-c_d ', 'getMe'), 'https://api.telegram.org/bot123:AB-c_d/getMe'); assert.equal(botUrl('1:a/../b?', 'getMe'), 'https://api.telegram.org/bot1:a%2F..%2Fb%3F/getMe');
  const js = read('options.js'); assert.match(js, /if \(who\?\.blind\) \{ askChatId\(token, link\?\.username\); return; \}/); assert.match(js, /target="_blank" rel="noopener noreferrer" href="\$\{esc\(botUrl\(token, 'getUpdates\?offset=-1'\)\)\}"/);
});

test('chưa nối hoặc mạng chặn: có ngay đường khác là bảng chia sẻ của iPad, hoặc chép dán trên máy tính; chữ phải soạn sẵn trước cú chạm', () => {
  const js = read('discover.js'); assert.match(js, /data-other>\$\{TOUCH \? 'Chia sẻ danh sách' : 'Chép danh sách'\}/); assert.match(js, /\[reply\?\.needsSetup \? 'connect' : reply\?\.reason !== undefined \? 'check' : '', SHARE \? 'other' : ''\]\.filter\(Boolean\)/);
  const click = js.match(/\$\('told'\)\.addEventListener\('click'[\s\S]*?\n\}\);/)[0]; assert.ok(click.indexOf('await') === click.indexOf('await sendText(SHARE)'), 'chờ việc khác trước khi mở bảng chia sẻ là Safari không cho mở nữa'); assert.match(js, /\}, 5000\);\n\s+const reply = await send\(nha \? 'FIRMS_TO_TELEGRAM' : 'DISCOVER_TO_TELEGRAM'/);
});

test('Bộ săn: mỗi loại một biểu mẫu đúng các ô nó dùng, loại nào cũng có lời giải thích', () => {
  const html = read('hunts.html'), js = read('hunts.js'), kinds = HUNT_KINDS.map((kind) => kind.value); assert.deepEqual(kinds, ['words', 'tbmt', 'plan', 'follow']);
  const boxes = [...html.matchAll(/data-for="([^"]+)"[^>]*>([\s\S]*?)(?=<(?:div|label)[^>]*data-for=|<\/form>)/g)].map(([, use, inner]) => ({ use: use.split(' '), ids: [...inner.matchAll(/<(?:input|select)[^>]*id="([^"]+)"/g)].map((one) => one[1]) }));
  for (const box of boxes) for (const kind of box.use) assert.ok(kinds.includes(kind), `loại lạ: ${kind}`);
  const fields = (kind) => boxes.filter((box) => box.use.includes(kind)).flatMap((box) => box.ids.slice(0, 2)), has = (kind, yes, no) => { const list = fields(kind); for (const id of yes) assert.ok(list.includes(id), `${kind} thiếu ô ${id}`); for (const id of no) assert.ok(!list.includes(id), `${kind} thừa ô ${id}`); };
  has('words', ['words', 'province', 'category', 'days', 'side', 'minPrice'], ['investor', 'keyword', 'mustKeywords', 'delta']); has('tbmt', ['investor', 'keyword', 'mustKeywords', 'delta', 'minPrice'], ['words', 'days', 'side']); has('plan', ['investor', 'keyword'], ['words', 'delta']); has('follow', [], ['words', 'investor', 'province', 'category', 'delta', 'minPrice']);
  for (const kind of kinds) assert.match(js, new RegExp(`KIND_HINT = \\{[^\\n]*\\b${kind}: '`), `thiếu lời giải thích cho ${kind}`);
  assert.match(js, /\}else fillHunt\(null\);\nrefresh\(\);/, 'mở trang là biểu mẫu đã đúng loại, không phải chờ người dùng đổi loại');
});

test('lệnh nào các trang gửi đi cũng có chỗ nhận ở phần nền', () => {
  const list = (dir, keep) => fs.readdirSync(new URL(`../GiaoSuCuiBap/${dir}`, import.meta.url)).filter((name) => keep.test(name)).map((name) => read(`${dir}${name}`)), nen = [read('background.js'), ...list('lib/handlers/', /\.js$/), ...list('lib/', /^runtime-.*\.js$/)].join('\n');
  for (const name of ['options.js', 'discover.js', 'hunts.js', 'home.js', 'lib/firms-panel.js']) {
    const sent = [...read(name).matchAll(/\b(?:send|msg)\(([^()]*?'[A-Z][A-Z_]{4,}'[^()]*?)[,)]/g)].flatMap(([, inside]) => inside.match(/[A-Z][A-Z_]{4,}/g)); assert.ok(sent.length > 0, name);
    for (const type of new Set(sent)) assert.match(nen, new RegExp(`case '${type}'|\\b${type}\\s*[:(,}]`), `${name} gửi ${type} nhưng không ai nhận`);
  }
});

test('trang tìm: ba nút dưới kết quả, câu trả lời hiện ngay dưới nút; đặt lịch lấy đúng khoảng giá đang lọc', () => {
  const html = read('discover.html'), js = read('discover.js'), row = html.match(/class="dc-send"[\s\S]*?<\/div>/)[0];
  // 4.32.0 thêm nút thứ tư, tải báo cáo đánh giá của các gói đã có kết quả; nút này ẩn cho tới khi biết máy tải được và có gói như vậy.
  assert.deepEqual([...row.matchAll(/id="(\w+)"/g)].map((one) => one[1]), ['tele', 'hunt', 'excel', 'reports']); assert.match(row, /<button id="reports"[^>]* hidden>/); assert.match(html, /id="told"[^>]*role="status"/); assert.match(js, /box\.scrollIntoView\?\.\(\{ block: 'nearest'/);
  assert.match(js, /SAVE_DISCOVER_DAILY', \{ times, onlyOpen: \$\('daily-open'\)\.checked, firms: \$\('daily-firms'\)\.checked, minPrice: VIEW\.minPrice, maxPrice: VIEW\.maxPrice \}/);
  assert.match(js, /if \(busy && !OTHER && busy\.kind !== 'firms'\) void loadFollows\(\)/, 'bot hoặc bộ săn vừa xong thì xem lại danh sách theo dõi; đọc hồ sơ nhà thầu thì không dính gì tới danh sách đó');
});

test('chỉ báo gói chưa mở thầu thì không hứa báo kết quả: khung đặt lịch, tin lượt đầu, câu trả lời của bot dùng chung một câu', () => {
  assert.equal(tellsWhat('chua'), 'có gói mới hoặc đổi hạn nộp'); assert.equal(tellsWhat(''), 'có gói mới, đổi hạn nộp hoặc vừa có kết quả');
  const hunt = (side) => ({ name: 'Hồ chứa', times: ['06:30'], criteria: { keyword: 'hồ chứa', province: 'Tỉnh Lâm Đồng', side } }), pack = { id: 'TB:1', name: 'Sửa chữa hồ A', stage: 'OPEN', side: 'chua', closeDate: '2027-01-05T02:00:00Z', relevance: {} }, first = (side) => huntMessages({ hunt: hunt(side), first: true, packs: [pack], now: Date.parse('2026-12-26T01:00:00Z'), labels: {}, order: [] }).join('\n');
  assert.match(first('chua'), /chỉ nhắn khi có gói mới hoặc đổi hạn nộp\./); assert.match(first(''), /hoặc vừa có kết quả\./); assert.match(read('discover.js'), /tellsWhat\(\$\('daily-open'\)\.checked \? 'chua' : ''\)/); assert.match(read('lib/runtime-bot.js'), /tellsWhat\(session\.side === 'chua' \? 'chua' : ''\)/);
});

test('trang Hôm nay gọi đúng tên từng loại bộ săn', () => {
  const now = Date.parse('2026-12-26T01:00:00Z'), hunt = (kind, id) => ({ id, name: `Bộ ${kind}`, kind, enabled: true, times: ['06:30'], criteria: {} });
  const { hunts } = buildHomeSummary({ hunts: [hunt('words', 'a'), hunt('follow', FOLLOW_HUNT_ID), hunt('plan', 'c'), hunt('tbmt', 'd')] }, now); assert.deepEqual(hunts.map((one) => one.kind).sort(), ['follow', 'plan', 'tbmt', 'words']);
  assert.equal(new Set(HUNT_KINDS.map((kind) => kind.short)).size, 4); assert.match(read('home.js'), /huntKind\(h\.kind\)\.short/);
});

test('trang quyền riêng tư nói rõ gửi gì qua Telegram, đọc tin của ai', () => {
  const text = read('privacy.html'); assert.match(text, /Nội dung đó đi qua máy chủ của Telegram/); assert.match(text, /Nhận câu hỏi từ Telegram<\/b> \(tùy chọn, mặc định tắt\)/); assert.match(text, /tin của người khác không được xử lý/);
});
