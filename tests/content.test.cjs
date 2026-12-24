const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

// Dùng context riêng, không truy cập mạng kể cả khi chạy qua CDP.
let browser, context;
before(async () => {
  browser = process.env.CWT_CDP
    ? await chromium.connectOverCDP(process.env.CWT_CDP, { noDefaults: true })
    : await chromium.launch({ channel: 'chrome', headless: true });
  context = await browser.newContext({ offline: true });
});
after(async () => {
  await context?.close();
  await browser?.close();
});

const pixel = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
const image = id => `<div data-cwtag="[preview id=${id}]"><img class="_filePreview" width="120" height="80" data-file-id="${id}" src="${pixel}#${id}"></div>`;
const file = id => `<div class="chatInfo">${image(id)}<div data-cwopen="[download:${id}]"><a>file.png</a>
  <a class="_filePreviewButton _filePreview" data-file-id="${id}" data-mime-type="image/png">Preview</a></div></div>`;
const quote = body => `<div class="dev_quote chatQuote" data-cwopen="[qt]"><div class="chatQuote__title">Old sender</div><div class="quoteText">${body}</div></div>`;
const message = (id, html) => `<div class="_message" data-mid="${id}"><pre>${html}</pre></div>`;

async function fixture(t, html, autoTranslate = false, extra = {}) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(30000); // máy CI chậm lúc Chrome vừa khởi động
  await page.setContent('<!doctype html><base href="https://chat.example.test/">' + html);
  await page.evaluate(([autoTranslate, extra]) => {
    window.requests = [];
    window.chrome = window.chrome || {};
    chrome.storage = { sync: { get: (defaults, cb) => cb({ ...defaults, autoConsent: 'auto', engine: 'openai', autoTranslate, uiLang: 'vi', ...extra }) }, onChanged: { addListener(cb) { window.changeSettings = patch => cb(patch, 'sync'); } } };
    chrome.i18n = { getUILanguage: () => 'vi' };
    chrome.runtime = { sendMessage(msg, cb) {
      window.requests.push(msg);
      if (msg.type === 'consent-info') return cb(window.info || { ok: true, engine: 'Google Translate', sends: ['sendsMessages', 'sendsDraft'] });
      if (msg.type === 'suggest') return window.answerSuggest(msg, cb);
      cb({ ok: true, translated: msg.type === 'summarize' ? '- summary' : 'translated' });
    } };
    window.answerSuggest = (msg, cb) => cb({ ok: true, suggestions: [{ reply: '承知しました。', meaning: 'Tôi đã hiểu.' }, { reply: '<b>＿＿</b>に送ります。', meaning: 'Tôi sẽ gửi vào ＿＿.' }] });
  }, [autoTranslate, extra]);
  await page.addStyleTag({ path: path.resolve(__dirname, '../dropdown.css') });
  await page.addStyleTag({ path: path.resolve(__dirname, '../content.css') });
  await page.addScriptTag({ path: path.resolve(__dirname, '../i18n.js') });
  await page.addScriptTag({ path: path.resolve(__dirname, '../content.js') });
  return page;
}
const requests = page => page.evaluate(() => window.requests);
const summarize = (page, id = 1) => page.locator(`._message[data-mid="${id}"] .cwt-summary-btn`).click();
const summary = text => ({ type: 'summarize', target: 'vi', text });

test('nested quotes, repeated quotes and reply references contribute context only once', async t => {
  const page = await fixture(t, message(2, quote('Earlier') + 'Question') + message(1,
    quote(quote('Older') + 'Question') + quote('Question') +
    '<div data-cwtag="[rp aid=1 to=1-2]"><div class="_replyMessage chatTimeLineReply" data-mid="2">Reply</div></div>' +
    '<span>Testさん\nYes<br>tomorrow</span>'), true);
  await page.waitForSelector('._message[data-mid="1"] pre', { state: 'hidden' });
  await summarize(page);
  const calls = await requests(page);
  assert.equal(calls.find(r => r.type === 'translate' && r.text === 'Yes\ntomorrow').context, 'Question');
  assert.deepEqual(calls.filter(r => r.type === 'summarize'), [summary('Yes\ntomorrow')]);
});

test('reply without quote uses only original author text and ignores quoted attachments', async t => {
  const page = await fixture(t, message(2, quote('Old') + 'Question' + file(2)) +
    message(1, '<span class="_replyMessage" data-mid="2">Reply</span>Yes'));
  await summarize(page);
  await page.locator('[data-mid="1"] .cwt-translate-btn:not(.cwt-summary-btn)').click();
  assert.deepEqual(await requests(page), [summary('Yes'), { type: 'translate', text: 'Yes', context: 'Question', target: 'vi', manual: true }]);
  assert.equal(await page.locator('.cwt-summary-image').count(), 0);
});

test('image plus text stays with its source and never enters the prompt, including when toggled', async t => {
  const page = await fixture(t, message(1, quote('Past' + file(9)) + 'Update' + file(1) + image(1) + image(2) +
    '<img class="ui_emoticon" src="' + pixel + '"><img class="_avatarHoverTip" src="' + pixel + '">') + message(2, file(3)));
  await summarize(page);
  await summarize(page);
  assert.equal(await page.locator('.cwt-summary-text').isVisible(), false);
  await summarize(page);
  assert.deepEqual(await requests(page), [summary('Update')]);
  const images = page.locator('[data-mid="1"] .cwt-summary-image');
  assert.deepEqual(await images.evaluateAll(async imgs => Promise.all(imgs.map(async img => {
    await img.decode();
    return [img.src.split('#')[1], img.naturalWidth];
  }))), [['1', 1], ['2', 1]]);
  assert.equal(await page.locator('[data-mid="2"] .cwt-summary-image').count(), 0);
});

test('image-only messages with and without pre render locally, quoted images never become new attachments', async t => {
  const page = await fixture(t, message(1, file(1)) + message(2, quote('Old' + file(2))) +
    `<div class="_message" data-mid="3">${image(3)}</div>`);
  for (const id of [1, 2, 3]) {
    await summarize(page, id);
    assert.equal(await page.locator(`[data-mid="${id}"] .cwt-summary-image`).count(), id === 2 ? 0 : 1);
  }
  assert.deepEqual(await requests(page), []);
});

test('localized and raw nested Chatwork quote tags preserve the new author text', async t => {
  const page = await fixture(t, message(1, '[qt][qtmeta aid=4 time=7]Question[qt]Old[/qt][/qt]\nReply') +
    message(2, '[Trích dẫn aid=1]Question[Trích dẫn aid=2]Old[/Trích dẫn][/Trích dẫn]Reply'));
  await summarize(page);
  await summarize(page, 2);
  assert.deepEqual(await requests(page), [summary('Reply'), summary('Reply')]);
});

test('auto translation leaves an image-only message visible without any API request', async t => {
  const page = await fixture(t, message(1, file(1)), true);
  await summarize(page);
  assert.deepEqual(await requests(page), []);
  assert.ok(await page.locator('pre img').isVisible());
  assert.ok(await page.locator('.cwt-summary-image').isVisible());
});

test('raw quote around an actual preview excludes the old image and preserves the new one', async t => {
  const page = await fixture(t, message(1, '[qt]Old' + file(1) + '[/qt]Today' + file(2)));
  await summarize(page);
  assert.deepEqual(await requests(page), [summary('Today')]);
  assert.deepEqual(await page.locator('.cwt-summary-image').evaluateAll(imgs => imgs.map(i => i.src.split('#')[1])), ['2']);
});

test('composer translates only the new reply and keeps nested history out of context', async t => {
  const page = await fixture(t, '<div><textarea id="_chatText"></textarea></div>');
  await page.locator('#_chatText').fill('[qt][qtmeta aid=3 time=2]Question[qt]Older[/qt][/qt]\nYes');
  await page.waitForFunction(() => window.requests.length === 2);
  const [request, back] = await requests(page);
  assert.deepEqual(request, { type: 'translate', text: 'Yes', context: 'Question', target: 'ja', draft: true });
  assert.equal(back.target, 'vi');
  assert.equal(back.text, 'translated');
});

test('manual translation and summary buttons share a message without losing its source image', async t => {
  const page = await fixture(t, message(1, 'New' + file(1)));
  const translate = page.locator('.cwt-translate-btn:not(.cwt-summary-btn)');
  await translate.click();
  assert.ok(await page.locator('.cwt-translated-text').isVisible());
  await summarize(page);
  assert.ok(await page.locator('.cwt-summary-image').isVisible());
  await translate.click();
  assert.ok(await page.locator('pre img').isVisible());
  assert.ok(await page.locator('.cwt-summary-image').isVisible());
  const calls = await requests(page);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].type, 'translate');
  assert.equal(calls[0].text, 'New');
  assert.deepEqual(calls[1], summary('New'));
});

const translateButton = page => page.locator('.cwt-translate-btn:not(.cwt-summary-btn)');
const download = 'https://files.example.test/v1/42?file=a%20b.png&key=123#view';

test('reply keeps the very same thumbnail, file link and Preview handlers across translation toggles', async t => {
  const page = await fixture(t, message(1,
    '<div data-cwtag="[rp aid=1 to=2-3]"><div class="_replyMessage" data-mid="3">Reply</div></div>' +
    '<span class="author">Testさん\nご確認ください。</span>' +
    file(42).replace('<a>file.png', `<a class="download" href="${download}">file.png`)));
  await page.evaluate(() => {
    window.hits = [];
    for (const selector of ['img._filePreview', '.download', '._filePreviewButton']) {
      document.querySelector(selector).addEventListener('click', e => {
        e.preventDefault();
        window.hits.push(selector);
      });
    }
  });
  for (const translated of [true, false, true]) {
    await translateButton(page).click();
    assert.equal(await page.locator('.author').isVisible(), !translated);
    assert.equal(await page.locator('.cwt-translated-text').isVisible(), translated);
    assert.equal(await page.locator('.download').getAttribute('href'), download);
    for (const selector of ['img._filePreview', '.download', '._filePreviewButton']) {
      const control = page.locator(selector);
      assert.ok(await control.isVisible(), selector);
      await control.click();
    }
  }
  assert.deepEqual(await page.evaluate(() => window.hits), Array(3).fill(['img._filePreview', '.download', '._filePreviewButton']).flat());
  const calls = await requests(page);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].text, 'ご確認ください。');
  await summarize(page);
  assert.ok(await page.locator('.cwt-summary-image').isVisible());
});

const longURL = 'https://example.test/' + 'docs/'.repeat(60) + 'file_(1)?a=1&b=two%2Bthree&c=xyz#section-999';
async function mockTranslation(page, transform) {
  await page.evaluate(transform => {
    chrome.runtime.sendMessage = (msg, cb) => {
      window.requests.push(msg);
      const translated = transform === 'wrap'
        ? msg.text.replace('参照', 'Xem').replaceAll('CWT', 'C\nWT').replaceAll('_', ' _ ')
        : transform;
      cb({ ok: true, translated });
    };
  }, transform);
}
const links = page => page.locator('.cwt-translated-text a').evaluateAll(nodes => nodes.map(a => [a.getAttribute('href'), a.textContent]));

test('source anchor labels and long URLs survive engine line wrapping, query strings and adjacent punctuation', async t => {
  const page = await fixture(t, message(1,
    `参照「<a href="${longURL}">資料 <b>v2</b></a>」 (<span>${longURL}</span>)。www.example.test/a?b=c#d, ` +
    '<a href="https://example.test/start?redirect=a%2Fb#end!">Go!</a>'));
  await mockTranslation(page, 'wrap');
  await translateButton(page).click();
  const request = (await requests(page))[0].text;
  assert.doesNotMatch(request, /example\.test|資料|Go!/);
  assert.deepEqual(await links(page), [
    [longURL, '資料 v2'], [longURL, longURL], ['https://www.example.test/a?b=c#d', 'www.example.test/a?b=c#d'],
    ['https://example.test/start?redirect=a%2Fb#end!', 'Go!'],
  ]);
  assert.equal(await page.locator('.cwt-translated-text').textContent(), `Xem「資料 v2」 (${longURL})。www.example.test/a?b=c#d, Go!`);
});

test('dropped markers and a truncated URL from the engine never replace the real href', async t => {
  const page = await fixture(t, message(1, `こちら <a href="${longURL}">詳細</a> ${longURL}`));
  await mockTranslation(page, 'Xem https://example.test/docs/\nfile_(1)?a=1&amp;b=two%2');
  await translateButton(page).click();
  assert.deepEqual(await links(page), [[longURL, '詳細'], [longURL, longURL]]);
  await translateButton(page).click();
  assert.equal(await page.locator('pre a').getAttribute('href'), longURL);
});

test('auto translation keeps a late file visible when Chatwork inserts or replaces its preview', async t => {
  const page = await fixture(t, message(1, '<span>確認してください。</span>'), true);
  await page.waitForSelector('.cwt-translated-text');
  await page.locator('pre').evaluate((pre, html) => pre.insertAdjacentHTML('beforeend', html), file(99));
  assert.ok(await page.locator('pre img').isVisible());
  await page.locator('.chatInfo').evaluate((parent, html) => { parent.innerHTML = html; }, image(100));
  assert.ok(await page.locator('pre img[data-file-id="100"]').isVisible());
  assert.equal((await requests(page)).length, 1);
  await translateButton(page).click();
  assert.ok(await page.locator('pre span').isVisible());
  assert.ok(await page.locator('pre img').isVisible());
});

test('fallback uses source order for mixed plain URLs and anchors and ignores untrusted HTML', async t => {
  const page = await fixture(t, message(1, `参照 <span>${longURL}</span> / <a href="/page?foo=1&amp;bar=2#part">Open</a>`));
  await mockTranslation(page, '<img src="https://example.test/x"> Không còn dấu ⟦CWT_');
  await translateButton(page).click();
  assert.deepEqual(await links(page), [[longURL, longURL], ['/page?foo=1&bar=2#part', 'Open']]);
  assert.equal(await page.locator('.cwt-translated-text img').count(), 0);
  assert.doesNotMatch(await page.locator('.cwt-translated-text').textContent(), /CWT/);
});

test('link-only messages keep their labels locally without an engine call', async t => {
  const page = await fixture(t, message(1, `<a href="${longURL}">資料</a>\n${download}`));
  await translateButton(page).click();
  assert.deepEqual(await links(page), [[longURL, '資料'], [download, download]]);
  assert.deepEqual(await requests(page), []);
});

test('reordered and duplicated markers keep each original link clickable exactly once', async t => {
  const page = await fixture(t, message(1, `資料 <a href="${download}">PNG</a> と <a href="${longURL}">PDF</a>`));
  await mockTranslation(page, 'Tệp ⟦CWT_2⟧ rồi đến ⟦CWT_1⟧ ⟦CWT_1⟧');
  await translateButton(page).click();
  assert.deepEqual(await links(page), [[longURL, 'PDF'], [download, 'PNG']]);
  await page.locator('.cwt-translated-text').evaluate(node => {
    node.addEventListener('click', event => {
      event.preventDefault();
      window.clickedURL = event.target.href;
    });
  });
  await page.getByRole('link', { name: 'PDF' }).click();
  assert.equal(await page.evaluate(() => window.clickedURL), longURL);
});

test('email links stay clickable and the address never reaches the engine', async t => {
  const href = 'mailto:support@example.test?subject=Q%26A';
  const page = await fixture(t, message(1, `参照 <a href="${href}">support@example.test</a> <a href="javascript:void(0)">x</a>`));
  await mockTranslation(page, 'Gửi tới ⟦CWT_1⟧ <a href="mailto:evil@example.test">y</a>');
  await translateButton(page).click();
  assert.doesNotMatch((await requests(page))[0].text, /@|mailto/);
  assert.deepEqual(await links(page), [[href, 'support@example.test']]);
  assert.match(await page.locator('.cwt-translated-text').textContent(), /<a href="mailto:evil@example\.test">y<\/a>/);
});

const replyHeader = '<div data-cwtag="[rp aid=1 to=7-91]"><div class="_replyMessage chatTimeLineReply" data-mid="91"><p>Replied</p></div></div>';
const discussion = replyHeader + '<span>Sampleさん\n確認しました。<br>次の点です。</span>' +
  quote('■1. 昔の予定' + quote('Older history')) + '<span>日付は変わりますか？</span>' +
  quote('■2. 昔の依頼') + '<span>資料を共有します。</span>';
const authorText = '確認しました。\n次の点です。\n日付は変わりますか？\n資料を共有します。';

for (const order of [['translate'], ['summarize'], ['translate', 'summarize'], ['summarize', 'translate']]) {
  test('interleaved reply and quotes, separate source and real newlines: ' + order.join(' then '), async t => {
    const page = await fixture(t, message(1, discussion));
    await page.evaluate(() => {
      chrome.runtime.sendMessage = (msg, cb) => {
        window.requests.push(msg);
        cb({ ok: true, translated: msg.type === 'translate'
          ? 'Đã kiểm tra.\n\\nÝ tiếp theo.\\nCó đổi ngày không?\\r\\nSẽ chia sẻ tài liệu.'
          : '- Hỏi ngày mới.\\n- Sẽ chia sẻ tài liệu.' });
      };
    });
    for (const action of order) {
      if (action === 'translate') await translateButton(page).click();
      else await summarize(page);
    }
    const calls = await requests(page);
    assert.deepEqual(calls.map(c => c.type), order);
    for (const call of calls) {
      assert.equal(call.target, 'vi');
      assert.equal(call.text, authorText);
      assert.equal(call.context, call.type === 'translate' ? '■1. 昔の予定\n---\n■2. 昔の依頼' : undefined);
    }
    if (order.includes('translate')) {
      assert.equal(await page.locator('.cwt-translated-text').textContent(),
        'RepliedSampleさん\nĐã kiểm tra.\n\nÝ tiếp theo.\nCó đổi ngày không?\nSẽ chia sẻ tài liệu.');
    }
    if (order.includes('summarize')) {
      assert.equal(await page.locator('.cwt-summary-text').textContent(), '- Hỏi ngày mới.\n- Sẽ chia sẻ tài liệu.');
    }
  });
}

test('only reply metadata and nested quote never trigger an AI request', async t => {
  const page = await fixture(t, message(1, replyHeader + '<span>Testさん\n</span>' + quote(quote('Deep') + 'Old')));
  await translateButton(page).click();
  await summarize(page);
  assert.deepEqual(await requests(page), []);
  assert.match(await page.locator('.cwt-summary-text').innerText(), /Không có nội dung mới/);
  assert.ok(await page.locator('pre').isVisible());
});

test('summary ignores stale responses and old language after a settings change', async t => {
  const page = await fixture(t, message(1, '予定について確認します。'));
  await page.evaluate(() => {
    chrome.runtime.sendMessage = (msg, cb) => {
      window.requests.push(msg);
      if (msg.target === 'vi') window.finishOld = () => cb({ ok: true, translated: '- cũ' });
      else cb({ ok: true, translated: '- New' });
    };
  });
  await summarize(page);
  await page.evaluate(() => {
    window.changeSettings({ targetLang: { newValue: 'en' } });
    window.finishOld();
  });
  assert.equal(await page.locator('.cwt-summary-text:visible').count(), 0);
  await summarize(page);
  assert.equal(await page.locator('.cwt-summary-text').innerText(), '- New');
  await page.evaluate(() => window.changeSettings({ targetLang: { newValue: 'fr' } }));
  assert.equal(await page.locator('.cwt-summary-text:visible').count(), 0);
  await summarize(page);
  assert.deepEqual((await requests(page)).map(m => m.target), ['vi', 'en', 'fr']);
});

test('escaped prose separators preserve code, paths, URL bytes, and existing blank lines', async t => {
  const path = String.raw`C:\new\notes.txt`;
  const script = String.raw`const v = "line\nnext";`;
  const code = '`a\\nb`';
  const url = String.raw`https://example.test/query?q=a\nnext&x=%5Cn#end`;
  const page = await fixture(t, message(1, `確認：\n${path}\n${script}\n${code}\n<a href="${url}">${url}</a>`));
  await mockTranslation(page, `Ghi chú:\\nTệp:\\n${path}\n\n${script}\\n${code}\\n⟦CWT_1⟧`);
  await translateButton(page).click();
  assert.equal(await page.locator('.cwt-translated-text').textContent(), `Ghi chú:\nTệp:\n${path}\n\n${script}\n${code}\n${url}`);
  assert.deepEqual(await links(page), [[url, url]]);
  await mockTranslation(page, `- Mở ${url}\n- Giữ ${code}\\n- Giữ ${path}`);
  await summarize(page);
  assert.equal(await page.locator('.cwt-summary-text').textContent(), `- Mở ${url}\n- Giữ ${code}\n- Giữ ${path}`);
});

test('raw recipient next to a quote and unwrapped quote body are not author content', async t => {
  const page = await fixture(t, message(1, replyHeader + 'Sampleさん\n<div class="quoteText">Quoted only</div>'));
  await summarize(page);
  await translateButton(page).click();
  assert.deepEqual(await requests(page), []);
});

test('translation after editing a message never restores old text or old href from cache', async t => {
  const page = await fixture(t, message(1, 'Old <a href="/before">Document</a>'));
  await mockTranslation(page, 'wrap');
  await translateButton(page).click();
  await translateButton(page).click();
  await page.locator('pre').evaluate(pre => { pre.innerHTML = 'New <a href="/after">Document</a>'; });
  await translateButton(page).click();
  assert.deepEqual(await links(page), [['/after', 'Document']]);
  assert.equal((await requests(page)).length, 2);
});

test('reply anchor is metadata and a JSON-encoded multiline response is decoded once', async t => {
  const page = await fixture(t, message(1, '<a href="/reply" class="_replyMessage" data-mid="91">Replied</a><span>Testさん\n一行目<br>二行目</span>'));
  await mockTranslation(page, JSON.stringify('Đầu\nCuối'));
  await translateButton(page).click();
  assert.equal(await page.locator('.cwt-translated-text').textContent(), 'RepliedTestさん\nĐầu\nCuối');
  assert.equal((await requests(page))[0].text, '一行目\n二行目');
  assert.deepEqual(await links(page), [['/reply', 'Replied']]);
});

test('target language change discards a pending translation and never uses replyLang', async t => {
  const page = await fixture(t, message(1, '見てください。'));
  await page.evaluate(() => {
    chrome.runtime.sendMessage = (msg, cb) => {
      window.requests.push(msg);
      if (msg.target === 'vi') window.finish = () => cb({ ok: true, translated: 'Cũ' });
      else cb({ ok: true, translated: 'Please check.' });
    };
  });
  await translateButton(page).click();
  await page.evaluate(() => {
    window.changeSettings({ targetLang: { newValue: 'en' }, replyLang: { newValue: 'fr' } });
    window.finish();
  });
  assert.equal(await page.locator('.cwt-translated-text:visible').count(), 0);
  await translateButton(page).click();
  assert.equal(await page.locator('.cwt-translated-text').textContent(), 'Please check.');
  assert.deepEqual((await requests(page)).map(m => m.target), ['vi', 'en']);
});

test('double-escaped paragraphs keep native breaks, code, UNC paths, and href intact', async t => {
  const unc = String.raw`\\network\new\name.txt`;
  const inline = '`a\\\\nb`';
  const page = await fixture(t, message(1, discussion + '<br>' + unc + '<br>' + inline + '<a href="' + longURL + '">QA</a>'));
  await mockTranslation(page, 'Đã xem.\\\\n\\\\nXác nhận.\\\\r\\\\n⟦CWT_1⟧\n' + unc + '\n' + inline);
  await translateButton(page).click();
  assert.equal(await page.locator('.cwt-translated-text').innerText(), 'Replied\n\nSampleさん\nĐã xem.\n\nXác nhận.\nQA\n' + unc + '\n' + inline);
  assert.deepEqual(await links(page), [[longURL,'QA']]);
  await mockTranslation(page, '- Xem lại.\\\\n- Giữ ' + inline);
  await summarize(page);
  assert.equal(await page.locator('.cwt-summary-text').innerText(), '- Xem lại.\n- Giữ ' + inline);
});

test('both buttons skip attachment controls and nested history in mixed Japanese and Vietnamese', async t => {
  const docs = '<div class="chatInfo"><div data-cwopen="[download:9]"><a href="/download/9">schedule.pdf</a><a class="_filePreviewButton">Preview</a></div></div>';
  const page = await fixture(t, message(1, replyHeader + '<span>Sampleさん\n確認します。<br>Gửi trước 16 giờ.</span>' +
    quote('Earlier question' + quote('Nested history')) + docs + file(71)));
  await translateButton(page).click();
  await summarize(page);
  const calls = await requests(page);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].text, '確認します。\nGửi trước 16 giờ.');
  assert.equal(calls[0].context, 'Earlier question');
  assert.deepEqual(calls[1], summary(calls[0].text));
  assert.ok(await page.locator('pre a[href="/download/9"]').isVisible());
  assert.ok(await page.locator('.cwt-summary-image').isVisible());
  assert.equal(await page.locator('pre ._filePreviewButton:visible').count(), 2);
});

test('recipient without the san suffix is not treated as the author when the name is known', async t => {
  const to = '<div data-cwtag="[To:7]"><div class="chatTimeLineTo"></div></div>';
  const page = await fixture(t, '<p data-testid="timeline_user-name">山田 太郎/Yamada Taro</p>' +
    message(1, to + '<span>山田 太郎/Yamada Taro\n承知しました。</span>') + message(2, to + '<span>OK\n明日送ります。</span>'));
  await summarize(page);
  await summarize(page, 2);
  assert.deepEqual(await requests(page), [summary('承知しました。'), summary('OK\n明日送ります。')]);
});

test('links on their own source line stay on their own line when the engine joins them', async t => {
  const link = n => `<a href="https://example.test/${n}">https://example.test/${n}</a>`;
  const page = await fixture(t, message(1, `状態：進行中\n${link(1)}\n確認してください。${link(2)}`));
  await page.evaluate(() => {
    chrome.runtime.sendMessage = (msg, cb) => cb({ ok: true, translated: 'Trạng thái: đang làm⟦CWT_1⟧ Hãy kiểm tra. ⟦CWT_2⟧' });
  });
  await page.locator('.cwt-translate-btn:not(.cwt-summary-btn)').click();
  assert.equal(await page.locator('.cwt-translated-text').textContent(),
    'Trạng thái: đang làm\nhttps://example.test/1\nHãy kiểm tra. https://example.test/2');
});

test('Chatwork horizontal rule separates lines instead of joining words', async t => {
  const page = await fixture(t, message(1, '進行中<hr data-cwtag="[hr]">確認してください。'));
  await summarize(page);
  assert.deepEqual(await requests(page), [summary('進行中\n確認してください。')]);
});

test('Google Docs preview control next to a link never becomes part of the URL or message', async t => {
  const url = 'https://drive.example.test/folders/abc';
  const page = await fixture(t, message(1, `画像：<span data-cwtag="${url}"><a href="${url}">${url}</a><a data-url="${url}" data-type="googledocs">Preview</a></span><span>\n確認してください。</span>`));
  await summarize(page);
  await page.locator('.cwt-translate-btn:not(.cwt-summary-btn)').click();
  assert.deepEqual((await requests(page)).map(r => r.text), [`画像：${url}\n確認してください。`, '画像：⟦CWT_1⟧\n確認してください。']);
});

const badge = (kind, aid) => kind === 'RE'
  ? `<div data-cwtag="[rp aid=${aid} to=1-9]"><div class="_replyMessage chatTimeLineReply" data-mid="9"><p>Replied to</p></div><button class="_profileUserIcon" data-aid="${aid}"></button></div>`
  : `<div data-cwtag="[To:${aid}]"><div class="chatTimeLineTo"><i>TO</i></div><button class="_profileUserIcon" data-aid="${aid}"></button></div>`;
const drive = n => `https://drive.example.test/folders/${n}`;
const driveLink = n => `<span data-cwtag="${drive(n)}"><a href="${drive(n)}">${drive(n)}</a><a class="_previewLink" data-url="${drive(n)}" data-type="googledocs">Preview</a></span>`;

test('translation keeps reply, CC recipients and clickable Preview controls in their original places', async t => {
  const page = await fixture(t, message(1, badge('RE', 1) + '<span>山田 太郎さん\nCC：</span>' + badge('TO', 2) +
    `<span>Sample User (VN)さん\n\n画像：</span>${driveLink('a')}<span>\nITEM1：</span>${driveLink('b')}<span>\n確認してください。</span>`));
  await page.evaluate(() => {
    window.previews = [];
    // Chatwork ủy quyền click theo class ở cấp document.
    document.addEventListener('click', e => { if (e.target.matches('._previewLink')) window.previews.push(e.target.dataset.url); });
    chrome.runtime.sendMessage = (msg, cb) => {
      window.requests.push(msg);
      cb({ ok: true, translated: msg.type === 'summarize' ? '- summary' : 'Ảnh: ⟦CWT_1⟧\nITEM1: ⟦CWT_2⟧\nHãy kiểm tra.' });
    };
  });
  const translate = page.locator('.cwt-translate-btn:not(.cwt-summary-btn)');
  for (let i = 0; i < 3; i++) await translate.click();
  assert.deepEqual((await requests(page)).map(r => r.text), ['画像：⟦CWT_1⟧\nITEM1：⟦CWT_2⟧\n確認してください。']);
  const out = page.locator('.cwt-translated-text');
  assert.equal(await out.textContent(), `Replied to山田 太郎さん\nCC：TOSample User (VN)さん\n\nẢnh: ${drive('a')} Preview\nITEM1: ${drive('b')} Preview\nHãy kiểm tra.`);
  assert.deepEqual(await out.locator('a[href]').evaluateAll(a => a.map(x => [x.getAttribute('href'), x.textContent])), [[drive('a'), drive('a')], [drive('b'), drive('b')]]);
  for (const control of await out.locator('._previewLink').all()) await control.click();
  assert.deepEqual(await page.evaluate(() => window.previews), [drive('a'), drive('b')]);
  await summarize(page);
  assert.equal((await requests(page)).at(-1).text, `CC：\n画像：${drive('a')}\nITEM1：${drive('b')}\n確認してください。`);
});

test('recipient in the middle of a message keeps its badge and name through the engine', async t => {
  const page = await fixture(t, message(1, badge('TO', 1) + '<span>Aさん\n明日はお休みです。\n\n</span>' + badge('TO', 2) + '<span>Bさん\n調整をお願いします。</span>'));
  await page.evaluate(() => {
    chrome.runtime.sendMessage = (msg, cb) => { window.requests.push(msg); cb({ ok: true, translated: 'Mai nghỉ.\n\n⟦CWT_1⟧ Nhờ điều chỉnh.' }); };
  });
  await page.locator('.cwt-translate-btn:not(.cwt-summary-btn)').click();
  assert.equal((await requests(page))[0].text, '明日はお休みです。\n\n⟦CWT_1⟧\n調整をお願いします。');
  assert.equal(await page.locator('.cwt-translated-text').textContent(), 'TOAさん\nMai nghỉ.\n\nTOBさん\nNhờ điều chỉnh.');
});

// Chatwork giả có đủ ô soạn tin và nút gửi, để mọi phần của extension đều hiện ra.
const composer = '<div id="_chatSendArea"><textarea id="_chatText"></textarea><div><div><button data-testid="timeline_send-message-button">Send</button></div></div></div>';

test('changing the interface language relabels everything on screen without any API request', async t => {
  const page = await fixture(t, message(1, 'Hello') + message(2, 'World') + message(3, file(1)) + composer, false, { targetLang: 'vi', replyLang: 'ja' });
  await page.locator('[data-mid="1"] .cwt-translate-btn').first().click();
  await summarize(page, 1);
  await page.evaluate(() => {
    window.answer = chrome.runtime.sendMessage;
    chrome.runtime.sendMessage = (msg, cb) => { window.requests.push(msg); cb({ ok: false, error: 'x', errorKey: 'errMissingKey', errorParams: { provider: 'Z.AI' } }); };
  });
  await summarize(page, 2);
  await summarize(page, 3);
  await page.fill('#_chatText', 'Draft');
  await page.locator('.cwt-compose-panel[data-state="error"]').waitFor();
  await page.locator('.cwt-free-btn').click();
  await page.fill('.cwt-free-input', 'Free');
  await page.getByText('Dịch thất bại').nth(1).waitFor();

  const before = await requests(page);
  const visible = () => page.evaluate(() => [...document.querySelectorAll('[data-cwt-ui]')]
    .flatMap(el => [el.textContent, el.title, el.placeholder, el.alt, el.ariaLabel]).filter(Boolean));
  const vietnamese = await visible();
  assert.ok(vietnamese.includes('Tóm tắt thất bại: Hãy nhập API key của Z.AI.'));

  await page.evaluate(() => window.changeSettings({ uiLang: { newValue: 'ja' } }));
  const japanese = await visible();
  assert.equal(japanese.length, vietnamese.length);
  for (const text of ['原文を表示', '翻訳', '要約', 'クイック翻訳', '翻訳して送信', 'コピー', '元のメッセージの添付画像', '翻訳したい文章を入力…',
    '要約できませんでした：Z.AI の API キーを入力してください。', '翻訳できませんでした']) assert.ok(japanese.includes(text), text);
  // Không còn chữ tiếng Việt nào sót lại ngoài bảng.
  assert.deepEqual(japanese.filter(text => /[à-ỹđ]/i.test(text)), []);
  assert.deepEqual(await requests(page), before);
  assert.equal(await page.locator('[data-mid="1"] .cwt-translated-text').innerText(), 'translated');
  assert.equal(await page.locator('[data-mid="1"] .cwt-summary-text').innerText(), '- summary');
  assert.equal(await page.locator('[data-mid="3"] .cwt-summary-image').count(), 1);
  assert.equal(await page.inputValue('.cwt-free-input'), 'Free');

  // Nút tạo sau khi đổi cũng theo ngôn ngữ mới.
  await page.evaluate(html => document.body.insertAdjacentHTML('beforeend', html), message(9, 'Later'));
  await page.locator('[data-mid="9"] .cwt-summary-btn').waitFor();
  assert.equal(await page.locator('[data-mid="9"] .cwt-summary-btn').innerText(), '要約');
});

// ===== Gợi ý trả lời =====
const ON = { suggestReplies: true };
const me = '<script>var MYID = "100";</script>';
const sendForm = '<form onsubmit="window.sent = true; return false"><textarea id="_chatText"></textarea><button data-testid="timeline_send-message-button">Send</button></form>';
// aid rỗng: tin liền sau của cùng một người, Chatwork không lặp lại avatar. Mỗi tin nằm trong một div riêng.
const from = (aid, id, html) => `<div><div class="_message" data-mid="${id}" data-testid="timeline_message"><div>${
  aid ? `<div class="_speaker"><div data-aid="${aid}"></div></div>` : ''}<pre>${html}</pre></div></div></div>`;
const room = messages => `${me}<div id="room" style="height:400px;overflow-y:auto">${messages}</div>${sendForm}`;
const suggestCalls = async page => (await requests(page)).filter(r => r.type === 'suggest');
const rowIds = page => page.locator('.cwt-replies').evaluateAll(rows => rows.map(r => r.closest('._message').dataset.mid));
const longRoom = count => room(Array.from({ length: count }, (_, i) => from(200, i + 1, `メッセージ ${i + 1}<br>確認お願いします。`)).join(''));
const settle = page => page.waitForTimeout(1100); // lâu hơn thời gian dừng trước khi gọi

test('replies are suggested only for messages other people wrote', async t => {
  const page = await fixture(t, room(from('', 1, '誰かの発言') + from(200, 2, quote('昔の質問') + '進めてください。') + from('', 3, '続きです。') +
    from(100, 4, '自分の発言') + from('', 5, '自分の続き') + from(200, 6, '<span data-cwtag="[dtext:chatroom_member_is]">T</span>') +
    from(200, 7, file(1)) + '<div class="_message" data-mid="8"><pre><span data-cwtag="[dtext:chatroom_mychat_created]">T</span></pre></div>' +
    '<div><div class="_message" data-mid="9" data-testid="timeline_message" data-deleted="1"></div></div>' + from('', 10, '削除後の続き')), false, ON);
  await page.locator('.cwt-reply').first().waitFor();
  assert.deepEqual(await rowIds(page), ['2', '3']);
  assert.deepEqual((await suggestCalls(page)).map(r => [r.text, r.context]).sort(), [['続きです。', undefined], ['進めてください。', '昔の質問']].sort());
});

test('nothing is suggested or sent while the switch is off, the engine is not ready or the own account is unknown', async t => {
  for (const [html, extra, ready] of [[longRoom(3), {}, true], [longRoom(3), ON, false], [longRoom(3).replace(me, ''), ON, true]]) {
    const page = await fixture(t, `<script>window.notReady = ${!ready}</script>` + html, false, extra);
    if (!ready) {
      await page.evaluate(() => {
        const send = chrome.runtime.sendMessage;
        chrome.runtime.sendMessage = (msg, cb) => msg.type === 'can-suggest' ? cb({ ok: false }) : send(msg, cb);
        changeSettings({ suggestReplies: { newValue: true } });
      });
    }
    await settle(page);
    assert.deepEqual(await rowIds(page), []);
    assert.deepEqual(await suggestCalls(page), []);
  }
});

test('clicking a suggestion adds it after the draft and never sends', async t => {
  const page = await fixture(t, room(from(200, 1, '確認お願いします。')), false, ON);
  await page.locator('.cwt-reply').first().waitFor();
  await page.locator('#_chatText').fill('下書き');
  await page.locator('.cwt-reply').nth(1).click();
  await page.locator('.cwt-reply').nth(0).click();
  assert.equal(await page.inputValue('#_chatText'), '下書き\n<b>＿＿</b>に送ります。\n承知しました。');
  assert.equal(await page.locator('.cwt-reply b').count(), 0);
  assert.deepEqual(await page.locator('.cwt-reply').first().locator('span').allTextContents(), ['承知しました。', 'Tôi đã hiểu.']);
  await settle(page);
  assert.equal(await page.evaluate(() => window.sent), undefined);
  assert.deepEqual((await requests(page)).filter(r => r.type === 'translate'), []);
});

test('scrolling past messages sends nothing, and at most two requests run at once', async t => {
  const page = await fixture(t, longRoom(60), false, ON);
  await page.evaluate(() => {
    window.held = [];
    window.answerSuggest = (msg, cb) => { window.held.push(() => cb({ ok: true, suggestions: [{ reply: msg.text, meaning: 'x' }] })); };
  });
  const heights = () => page.evaluate(() => [room.scrollHeight, room.scrollTop]);
  const before = await heights();
  await page.evaluate(async () => {
    for (let y = 0; y < room.scrollHeight; y += 200) { room.scrollTop = y; await new Promise(r => setTimeout(r, 25)); }
    room.scrollTop = 0;
  });
  assert.deepEqual(await suggestCalls(page), []);
  await settle(page);
  assert.equal((await suggestCalls(page)).length, 2);
  const visible = await page.evaluate(async () => {
    const box = room.getBoundingClientRect();
    const count = [...document.querySelectorAll('.cwt-replies')].filter(r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2 <= box.bottom && b.bottom > box.top; }).length;
    while (window.held.length) { window.held.shift()(); await new Promise(r => setTimeout(r, 20)); }
    return count;
  });
  assert.equal((await suggestCalls(page)).length, visible);
  assert.deepEqual(await heights(), before, 'suggestions must not move the list');
  // Cuộn đi rồi quay lại: dùng kết quả đã nhớ.
  await page.evaluate(async () => { room.scrollTop = 200; await new Promise(r => setTimeout(r, 100)); room.scrollTop = 0; });
  await settle(page);
  assert.equal((await suggestCalls(page)).length, visible);
});

test('an edited message drops its old suggestions and asks again', async t => {
  const page = await fixture(t, room(from(200, 1, '明日お願いします。')), false, ON);
  await page.locator('.cwt-reply').first().waitFor();
  await page.evaluate(() => { document.querySelector('pre').firstChild.data = '来週お願いします。'; });
  await page.locator('.cwt-reply').first().waitFor({ state: 'detached' });
  await page.locator('.cwt-reply').first().waitFor();
  assert.deepEqual((await suggestCalls(page)).map(r => r.text), ['明日お願いします。', '来週お願いします。']);
});

test('a rate limit pauses every request, and turning the switch off removes the row', async t => {
  const page = await fixture(t, longRoom(30), false, ON);
  await page.evaluate(() => { window.answerSuggest = (_msg, cb) => cb({ ok: false, stop: true, errorKey: 'errRateLimit', errorParams: { provider: 'Z.AI' } }); });
  await page.getByText('Tạm dừng gợi ý 5 phút').first().waitFor();
  const { length } = await suggestCalls(page);
  assert.ok(length <= 2, `${length} requests`);
  await page.evaluate(() => { room.scrollTop = 1200; });
  await settle(page);
  assert.equal((await suggestCalls(page)).length, length);
  await page.evaluate(() => changeSettings({ suggestReplies: { newValue: false } }));
  assert.deepEqual(await rowIds(page), []);
});

test('a failed suggestion leaves translation and summary working', async t => {
  const page = await fixture(t, room(from(200, 1, '確認お願いします。')), false, ON);
  await page.evaluate(() => { window.answerSuggest = (_msg, cb) => cb({ ok: false, errorKey: 'errSuggestFormat' }); });
  await page.getByText('Chưa gợi ý được').waitFor();
  await summarize(page);
  assert.equal(await page.locator('.cwt-summary-text').textContent(), '- summary');
  await translateButton(page).click();
  assert.equal(await page.locator('.cwt-translated-text').textContent(), 'translated');
  assert.equal((await suggestCalls(page)).length, 1);
});

test('suggestions keep to their own row below the buttons at any width', async t => {
  const page = await fixture(t, room(from(200, 1, '確認お願いします。') + from(100, 2, '自分のメッセージ')), false, ON);
  const answered = page.evaluate(() => new Promise(resolve => { window.answerSuggest = (_msg, cb) => resolve(window.answer = cb); }));
  const layout = () => page.evaluate(() => {
    const box = el => el.getBoundingClientRect();
    const [translate, summarize] = document.querySelectorAll('[data-mid="1"] .cwt-translate-btn');
    const content = document.querySelector('[data-mid="1"] .cwt-replies > *');
    return {
      gap: box(content).top - Math.max(box(translate).bottom, box(summarize).bottom),
      indent: box(content).left - box(translate).left,
      unused: box(document.querySelector('[data-mid="1"]')).right - box(document.querySelector('.cwt-replies')).right,
      height: document.getElementById('room').scrollHeight,
      message: box(document.querySelector('[data-mid="1"]')).height,
    };
  });
  await answered;
  const pending = {};
  for (const width of [1600, 900, 320]) {
    await page.setViewportSize({ width, height: 700 });
    pending[width] = await layout();
  }
  await page.evaluate(() => window.answer({ ok: true, suggestions: [{ reply: '承知しました。', meaning: 'Tôi đã hiểu.' }] }));
  await page.locator('.cwt-reply').waitFor();
  for (const width of [1600, 900, 320]) {
    await page.setViewportSize({ width, height: 700 });
    const shown = await layout();
    assert.deepEqual(shown, pending[width]); // gợi ý hiện ra không đẩy các tin khác
    assert.ok(shown.gap >= 4 && shown.gap <= 8, `${width}: ${shown.gap}`);
    assert.equal(shown.indent, 0);
    assert.equal(shown.unused, 8);
  }
  assert.deepEqual(await rowIds(page), ['1']);
  // Tin của mình và tin khi tắt công tắc không chừa hàng trống.
  const heights = () => page.locator('._message').evaluateAll(els => els.map(el => el.offsetHeight));
  const [withRow, own] = await heights();
  assert.ok(withRow > own + 40);
  await page.evaluate(() => changeSettings({ suggestReplies: { newValue: false } }));
  assert.deepEqual(await heights(), [own, own]);
});

test('the list stays at the bottom when suggestion rows are added', async t => {
  const page = await fixture(t, longRoom(20));
  await page.evaluate(() => { room.scrollTop = room.scrollHeight; changeSettings({ suggestReplies: { newValue: true } }); });
  await page.locator('.cwt-replies').first().waitFor({ state: 'attached' });
  const gap = () => page.evaluate(() => Math.round(room.scrollHeight - room.scrollTop - room.clientHeight));
  assert.equal(await gap(), 0);
  await page.evaluate(html => { room.insertAdjacentHTML('beforeend', html); room.scrollTop = room.scrollHeight; }, from(200, 99, '新しいメッセージ'));
  await page.locator('[data-mid="99"] .cwt-replies').waitFor();
  assert.equal(await gap(), 0);
});

test('languages nobody chose follow the interface language on an open page', async t => {
  const page = await fixture(t, message(1, 'Hello') + composer, false, { zaiDefaultsVersion: 3, langDefaults: true });
  await translateButton(page).click();
  await page.evaluate(() => window.changeSettings({ uiLang: { newValue: 'ja' } }));
  await page.fill('#_chatText', '下書き');
  await page.waitForFunction(() => window.requests.length === 4);
  // Tin đã dịch được dịch lại sang tiếng Nhật, nháp sang tiếng Việt, dịch ngược về tiếng Nhật.
  assert.deepEqual((await requests(page)).map(m => m.target), ['vi', 'ja', 'vi', 'ja']);
});

test('an existing user keeps the old languages even before the settings are migrated', async t => {
  const page = await fixture(t, message(1, 'Hello') + composer, false, { uiLang: 'ja', zaiDefaultsVersion: 3 });
  await translateButton(page).click();
  await page.evaluate(() => window.changeSettings({ langDefaults: { newValue: true }, targetLang: { newValue: 'vi' }, replyLang: { newValue: 'ja' } }));
  assert.deepEqual((await requests(page)).map(m => m.target), ['vi']);
});

test('quick translation shows the language the background chose', async t => {
  const page = await fixture(t, composer);
  await page.evaluate(() => {
    chrome.runtime.sendMessage = (msg, cb) => { window.requests.push(msg); cb({ ok: true, target: 'ja', translated: '明日送ります。' }); };
  });
  await page.locator('.cwt-free-btn').click();
  await page.fill('.cwt-free-input', 'Mai tôi gửi');
  await page.getByText('明日送ります。').waitFor();
  assert.equal(await page.locator('.cwt-free-label .cwt-compose-label-text').innerText(), 'Bản dịch');
  assert.equal(await page.locator('.cwt-free-lang-select').inputValue(), '');
  assert.equal(await page.locator('.cwt-free-lang-select').evaluate(el => el.options[el.selectedIndex].textContent), 'Tự động · Tiếng Nhật');
  assert.deepEqual(await requests(page), [{ type: 'quick-translate', text: 'Mai tôi gửi' }]);

  // Chọn đúng ngôn ngữ vừa được tự chọn vẫn phải ghim lại, và Tự động không còn ghi kèm ngôn ngữ cũ.
  await page.locator('.cwt-free-lang-select').selectOption('ja');
  assert.deepEqual((await requests(page)).at(-1), { type: 'quick-translate', text: 'Mai tôi gửi', target: 'ja' });
  assert.equal(await page.locator('.cwt-free-lang-select').inputValue(), 'ja');
  assert.equal(await page.locator('.cwt-free-lang-select').evaluate(el => el.options[0].textContent), 'Tự động');
});

test('the longest automatic target fits the Quick translate header in a narrow window', async t => {
  const page = await fixture(t, composer);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.evaluate(() => {
    chrome.runtime.sendMessage = (msg, cb) => cb({ ok: true, target: 'zh-CN', translated: '明天见。' });
  });
  await page.evaluate(() => document.querySelector('.cwt-free-btn').click());
  await page.locator('.cwt-free-input').fill('See you');
  await page.locator('.cwt-free-result-box[data-state="done"]').waitFor();
  const fit = await page.evaluate(() => {
    const q = s => document.querySelector(s);
    const [wrap, dir, close] = ['.cwt-free-title-wrap', '.cwt-free-dir', '.cwt-free-close'].map(s => q(s).getBoundingClientRect());
    const select = q('.cwt-free-lang-select');
    return { gapLeft: dir.left - wrap.right, gapRight: close.left - dir.right, close: close.width, clipped: select.scrollWidth > select.clientWidth };
  });
  assert.ok(fit.gapLeft >= 0 && fit.gapRight >= 0, JSON.stringify(fit));
  assert.equal(fit.close, 28);
  assert.equal(fit.clipped, false);
});

test('Shift+click translates and summarizes again instead of toggling or reusing saved results', async t => {
  const page = await fixture(t, message(1, 'Yes'));
  await page.evaluate(() => {
    let n = 0;
    chrome.runtime.sendMessage = (msg, cb) => { window.requests.push(msg); cb({ ok: true, translated: `${msg.type} ${++n}` }); };
  });
  await translateButton(page).click();
  await page.getByText('translate 1').waitFor();
  await translateButton(page).click({ modifiers: ['Shift'] });
  await page.getByText('translate 2').waitFor();
  assert.equal(await page.locator('.cwt-translated-text').count(), 1);
  await summarize(page);
  await page.getByText('summarize 3').waitFor();
  await page.locator('.cwt-summary-btn').click({ modifiers: ['Shift'] });
  await page.getByText('summarize 4').waitFor();
  assert.equal(await page.locator('.cwt-summary-text').count(), 1);
  await page.evaluate(() => {
    const ok = chrome.runtime.sendMessage;
    chrome.runtime.sendMessage = (msg, cb) => { chrome.runtime.sendMessage = ok; cb({ ok: false, errorKey: 'errCliNoHost' }); };
  });
  await page.locator('.cwt-summary-btn').click({ modifiers: ['Shift'] });
  await page.locator('.cwt-toast[data-tone="error"]').waitFor();
  assert.equal(await page.locator('.cwt-summary-text').innerText(), 'summarize 4');
  assert.deepEqual((await requests(page)).map(m => [m.type, m.fresh]), [
    ['translate', undefined], ['translate', true], ['summarize', undefined], ['summarize', true]]);
});

test('a failed redo does not leave the old translation or summary on an edited message', async t => {
  const page = await fixture(t, message(1, 'Meet at 3'));
  await translateButton(page).click();
  await page.locator('.cwt-translated-text').waitFor();
  // Tin không đổi thì dịch lại hỏng vẫn giữ bản dịch đang có.
  await page.evaluate(() => {
    const ok = chrome.runtime.sendMessage;
    chrome.runtime.sendMessage = (msg, cb) => { chrome.runtime.sendMessage = ok; cb({ ok: false, errorKey: 'errCliNoHost' }); };
  });
  // Nút Preview và khối tệp do Chatwork thêm sau không phải là sửa tin.
  await page.evaluate(() => document.querySelector('._message pre').insertAdjacentHTML('beforeend', '<a data-url="https://a.example">Preview</a><a class="_filePreviewButton" href="#f">file.png</a>'));
  await translateButton(page).click({ modifiers: ['Shift'] });
  await page.locator('.cwt-toast-close').click();
  await page.waitForFunction(() => !document.querySelector('.cwt-toast'));
  assert.equal(await page.locator('.cwt-translated-text').isVisible(), true);
  await summarize(page);
  await page.getByText('- summary').waitFor();
  await page.evaluate(() => {
    const pre = document.querySelector('._message pre');
    const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
    for (let n; (n = walker.nextNode());) n.data = n.data.replace('Meet at 3', 'Meet at 5');
    chrome.runtime.sendMessage = (msg, cb) => cb({ ok: false, errorKey: 'errCliNoHost' });
  });
  await translateButton(page).click({ modifiers: ['Shift'] });
  await page.locator('.cwt-toast[data-tone="error"]').waitFor();
  assert.equal(await page.locator('.cwt-translated-text').isVisible(), false);
  assert.equal(await page.locator('._message pre').isVisible(), true);
  await page.locator('.cwt-summary-btn').click({ modifiers: ['Shift'] });
  await page.waitForFunction(() => !document.querySelector('.cwt-summary-text').textContent.includes('- summary'));
});

test('a failed redo drops a translation whose link was edited', async t => {
  const page = await fixture(t, message(1, 'See <a href="https://a.example/old">doc</a> now'));
  await page.evaluate(() => { chrome.runtime.sendMessage = (msg, cb) => cb({ ok: true, translated: msg.text }); });
  await translateButton(page).click();
  await page.locator('.cwt-translated-text').waitFor();
  await page.evaluate(() => {
    document.querySelector('._message pre a').href = 'https://a.example/new';
    chrome.runtime.sendMessage = (msg, cb) => cb({ ok: false, errorKey: 'errCliNoHost' });
  });
  await translateButton(page).click({ modifiers: ['Shift'] });
  await page.locator('.cwt-toast[data-tone="error"]').waitFor();
  assert.equal(await page.locator('.cwt-translated-text').isVisible(), false);
});

test('composer buttons recreated in the same row stay compact, and a leaving Toast is not reused', async t => {
  const page = await fixture(t, `<div style="width:420px">${composer}</div>`);
  const compact = () => page.locator('.cwt-free-btn').evaluate(el => el.classList.contains('cwt-compact'));
  await page.waitForFunction(() => document.querySelector('.cwt-free-btn')?.classList.contains('cwt-compact'));
  await page.evaluate(() => document.querySelectorAll('.cwt-send-translated').forEach(el => el.remove()));
  await page.locator('.cwt-free-btn').waitFor();
  assert.equal(await compact(), true);

  await page.locator('.cwt-send-btn').click();
  const count = await page.evaluate(() => {
    document.querySelector('.cwt-toast').click();
    document.querySelector('.cwt-send-btn').click();
    return document.querySelectorAll('.cwt-toast:not(.cwt-toast-leaving)').length;
  });
  assert.equal(count, 1);
});

test('an invalidated runtime clears stale replies and prevents further sends', async t => {
  const page = await fixture(t, room(from(200, 1, '確認お願いします。')), false, ON);
  await page.locator('.cwt-reply').first().waitFor();
  await page.evaluate(html => {
    const send = chrome.runtime.sendMessage;
    chrome.runtime.sendMessage = (message, callback) => {
      if (message.type === 'suggest') {
        window.invalidatedSends = (window.invalidatedSends || 0) + 1;
        throw new Error('Extension context invalidated.');
      }
      send(message, callback);
    };
    document.getElementById('room').insertAdjacentHTML('beforeend', html);
  }, from(200, 2, '次の配送を確認してください。'));
  await page.locator('.cwt-replies').first().waitFor({ state: 'detached' });
  await page.locator('#_chatText').fill('Separate draft');
  await page.locator('[data-mid="1"] .cwt-summary-btn').click();
  await settle(page);
  assert.equal(await page.evaluate(() => window.invalidatedSends), 1);
  assert.deepEqual((await requests(page)).map(({ type }) => type), ['can-suggest', 'suggest']);
});

test('composer action buttons keep Send translation label visible while Quick translate compacts in a narrow Chatwork bar', async t => {
  // Mô phỏng thanh soạn tin Chatwork thật: không có CSS gap trên hàng flex, nút Send cao 32px
  const narrowComposer = `
    <div id="composerBar" style="display:flex;align-items:center;width:620px;padding:6px 8px;border:1px solid #ccc;box-sizing:border-box;">
      <label id="enterOpt" style="margin-right:auto;white-space:nowrap;font-size:12px;"><input type="checkbox"> Press Enter to send</label>
      <div><div><button id="sendBtn" data-testid="timeline_send-message-button" style="height:32px;padding:0 12px;white-space:nowrap;">Send</button></div></div>
    </div>
    <textarea id="_chatText"></textarea>
  `;
  const page = await fixture(t, narrowComposer, false, { uiLang: 'vi', autoTranslate: false });
  await page.locator('.cwt-free-btn').waitFor();

  const wide = await page.evaluate(() => {
    const sendH = Math.round(document.getElementById('sendBtn').getBoundingClientRect().height);
    const btns = [...document.querySelectorAll('.cwt-send-translated')];
    return {
      sendH,
      btns: btns.map(b => ({
        compact: b.classList.contains('cwt-compact'),
        height: Math.round(b.getBoundingClientRect().height),
        nowrap: getComputedStyle(b).whiteSpace,
        hasIcon: !!b.querySelector('.cwt-btn-icon svg'),
        labelVisible: getComputedStyle(b.querySelector('.cwt-btn-label')).display !== 'none',
        text: b.querySelector('.cwt-btn-label').textContent,
      })),
    };
  });
  assert.equal(wide.btns.length, 2);
  for (const item of wide.btns) {
    assert.equal(item.compact, false);
    assert.equal(item.height, wide.sendH, `wide height ${item.height} must match Send ${wide.sendH}`);
    assert.equal(item.nowrap, 'nowrap');
    assert.equal(item.hasIcon, true);
    assert.equal(item.labelVisible, true);
  }
  assert.equal(wide.btns[1].text, 'Gửi bản dịch');

  // Narrow composer bar (simulating Chrome Side Panel open beside Chatwork)
  await page.evaluate(() => { document.getElementById('composerBar').style.width = '360px'; });
  await page.waitForFunction(() => document.querySelector('.cwt-free-btn').classList.contains('cwt-compact'));
  const narrow = await page.evaluate(() => {
    const enter = document.getElementById('enterOpt').getBoundingClientRect();
    const send = document.getElementById('sendBtn').getBoundingClientRect();
    const free = document.querySelector('.cwt-free-btn');
    const sendTrans = document.querySelector('.cwt-send-btn');
    const info = b => ({
      rect: b.getBoundingClientRect(),
      compact: b.classList.contains('cwt-compact'),
      tight: b.classList.contains('cwt-tight'),
      labelHidden: getComputedStyle(b.querySelector('.cwt-btn-label')).display === 'none',
      labelText: b.querySelector('.cwt-btn-label').textContent,
      fontSize: parseFloat(getComputedStyle(b).fontSize),
      nowrap: getComputedStyle(b).whiteSpace,
      title: b.title,
      ariaLabel: b.ariaLabel,
    });
    const freeInfo = info(free);
    const sendInfo = info(sendTrans);
    const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const overlaps = [freeInfo.rect, sendInfo.rect].some(r => hit(r, enter) || hit(r, send)) || hit(freeInfo.rect, sendInfo.rect);
    const gapFromEnter = Math.round(freeInfo.rect.left - enter.right);
    const gapBetweenButtons = Math.round(sendInfo.rect.left - freeInfo.rect.right);
    const gapToSend = Math.round(send.left - sendInfo.rect.right);
    return { freeInfo, sendInfo, sendH: Math.round(send.height), overlaps, gapFromEnter, gapBetweenButtons, gapToSend };
  });
  assert.equal(narrow.overlaps, false);
  // Luôn có khoảng cách rõ ràng giữa Press Enter, 2 nút và nút Send, cùng chiều cao khớp nút Send
  assert.ok(narrow.gapFromEnter >= 6, `gap between Press Enter and Quick translate (${narrow.gapFromEnter}px)`);
  assert.ok(narrow.gapBetweenButtons >= 5, `gap between Quick and Send translation (${narrow.gapBetweenButtons}px)`);
  assert.ok(narrow.gapToSend >= 5, `gap between Send translation and Send (${narrow.gapToSend}px)`);
  // Nút Dịch nhanh thu gọn thành icon vuông khớp chiều cao nút Send
  assert.equal(narrow.freeInfo.compact, true);
  assert.equal(narrow.freeInfo.labelHidden, true);
  assert.equal(Math.round(narrow.freeInfo.rect.height), narrow.sendH);
  assert.ok(narrow.freeInfo.title.length > 0 && narrow.freeInfo.ariaLabel.length > 0);
  // Kiểm tra nút Send không tràn ra ngoài mép phải của thanh 360px
  const barRight = await page.evaluate(() => document.getElementById('composerBar').getBoundingClientRect().right);
  const sendRight = await page.evaluate(() => document.getElementById('sendBtn').getBoundingClientRect().right);
  assert.ok(sendRight <= barRight, `Send button overflowed composer bar (${sendRight} > ${barRight})`);
  assert.equal(narrow.sendInfo.compact, false);
  assert.equal(narrow.sendInfo.tight, true);
  assert.equal(narrow.sendInfo.labelHidden, false);
  assert.equal(narrow.sendInfo.labelText, 'Gửi bản dịch');
  assert.equal(narrow.sendInfo.nowrap, 'nowrap');
  assert.ok(narrow.sendInfo.fontSize >= 12, `send fontSize ${narrow.sendInfo.fontSize}`);
  assert.equal(Math.round(narrow.sendInfo.rect.height), narrow.sendH);

  // Đổi sang tiếng Anh và tiếng Nhật: chữ trên nút Gửi bản dịch vẫn hiện đúng và rõ ràng
  await page.evaluate(() => window.changeSettings({ uiLang: { oldValue: 'vi', newValue: 'en' } }));
  assert.equal(await page.locator('.cwt-send-btn .cwt-btn-label').innerText(), 'Send translation');
  await page.evaluate(() => window.changeSettings({ uiLang: { oldValue: 'en', newValue: 'ja' } }));
  assert.equal(await page.locator('.cwt-send-btn .cwt-btn-label').innerText(), '翻訳して送信');
});

test('stale translation and message errors show Worktrans Toast without window.alert or stealing focus', async t => {
  const html = `
    <div id="_chatSendArea">
      <div style="display:flex;align-items:center;">
        <div><div><button data-testid="timeline_send-message-button">Send</button></div></div>
      </div>
      <textarea id="_chatText">Chưa dịch xong</textarea>
    </div>
    ${message(1, '確認お願いします。')}
  `;
  const page = await fixture(t, html, false, { uiLang: 'vi', popupTheme: 'light', autoTranslate: false });
  await page.evaluate(() => {
    window.alertCalls = 0;
    window.alert = () => { window.alertCalls++; };
    chrome.runtime.sendMessage = (_msg, cb) => cb({ ok: false, errorKey: 'errNetwork', errorParams: { provider: 'OpenAI' } });
  });

  // Bấm Gửi bản dịch khi chưa có bản dịch khớp -> hiện Toast, không gọi alert, Toast không cướp focus
  await page.locator('.cwt-send-btn').click();
  const toast = page.locator('.cwt-toast[data-tone="notice"]');
  await toast.waitFor();
  assert.equal(await page.evaluate(() => window.alertCalls), 0);
  assert.equal(await page.evaluate(() => Boolean(document.activeElement?.closest('.cwt-toast-stack'))), false);
  assert.equal(await page.locator('.cwt-toast-stack').getAttribute('data-cwt-theme'), 'light');
  assert.match(await toast.innerText(), /Bản dịch chưa cập nhật/);

  // Focus lại ô chat rồi bấm vào Toast để đóng ngay -> vẫn giữ nguyên focus ở ô chat
  await page.locator('#_chatText').focus();
  assert.equal(await page.evaluate(() => document.activeElement?.id), '_chatText');

  // Đồng bộ theme tối trực tiếp
  await page.evaluate(() => window.changeSettings({ popupTheme: { oldValue: 'light', newValue: 'dark' } }));
  assert.equal(await page.locator('.cwt-toast-stack').getAttribute('data-cwt-theme'), 'dark');

  await toast.click();
  await page.waitForFunction(() => document.querySelectorAll('.cwt-toast').length === 0);
  assert.equal(await page.evaluate(() => document.activeElement?.id), '_chatText');

  // Lỗi dịch tin nhắn cũng hiện Toast dạng error và không gọi alert
  await translateButton(page).click();
  const errToast = page.locator('.cwt-toast[data-tone="error"]');
  await errToast.waitFor();
  assert.equal(await errToast.getAttribute('role'), 'alert');
  assert.equal(await page.evaluate(() => window.alertCalls), 0);
});

test('an error Toast stays until closed so its command can be selected and copied', async t => {
  const page = await fixture(t, message(1, 'Yes'));
  await page.evaluate(() => { chrome.runtime.sendMessage = (msg, cb) => cb({ ok: false, errorKey: 'errCliLogin', errorParams: { provider: 'Codex', login: 'codex login' } }); });
  await translateButton(page).click();
  const text = page.locator('.cwt-toast[data-tone="error"] .cwt-toast-msg');
  await text.click({ clickCount: 3 });
  assert.match(await page.evaluate(() => getSelection().toString()), /codex login/);
  await page.mouse.move(2, 600);
  await page.waitForTimeout(4300); // lâu hơn thời gian tự ẩn của thông báo thường
  assert.equal(await text.count(), 1);
  await page.locator('.cwt-toast-close').click();
  await page.waitForFunction(() => !document.querySelector('.cwt-toast'));
});

test('Toast can be closed with the keyboard and does not expire while its button is focused', async t => {
  const page = await fixture(t, `<div id="_chatSendArea"><div><div><div><button data-testid="timeline_send-message-button">Send</button></div></div></div>
    <textarea id="_chatText">Chưa dịch xong</textarea></div>`, false, { uiLang: 'vi' });
  await page.locator('#_chatText').focus();
  await page.evaluate(() => document.querySelector('.cwt-send-btn').click());
  const close = page.locator('.cwt-toast-close');
  await close.waitFor();
  for (let i = 0; i < 6 && !await close.evaluate(el => el === document.activeElement); i++) await page.keyboard.press('Tab');
  assert.equal(await close.evaluate(el => el === document.activeElement), true);
  assert.notEqual(await close.evaluate(el => getComputedStyle(el).outlineStyle), 'none');
  await page.waitForTimeout(4300); // lâu hơn thời gian tự ẩn
  assert.equal(await close.count(), 1);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !document.querySelector('.cwt-toast'));
  assert.equal(await page.evaluate(() => document.activeElement === document.body), false);
});

test('Quick Translate stays inside a short, narrow window with long text', async t => {
  const page = await fixture(t, `<div style="position:fixed;bottom:0;left:0;right:0" id="_chatSendArea"><div style="display:flex"><div><div><button data-testid="timeline_send-message-button">Send</button></div></div></div>
    <textarea id="_chatText"></textarea></div>`, false, { uiLang: 'vi', replyLang: 'ja' });
  await page.setViewportSize({ width: 480, height: 420 });
  const long = 'Một dòng khá dài để dịch.\n'.repeat(40);
  await page.evaluate(text => { chrome.runtime.sendMessage = (_msg, cb) => cb({ ok: true, translated: text, target: 'ja' }); }, long);
  await page.locator('.cwt-free-btn').click();
  await page.locator('.cwt-free-input').fill(long);
  await page.waitForFunction(() => document.querySelector('.cwt-free-result-box').dataset.state === 'done');
  await page.waitForTimeout(250);
  const box = await page.locator('.cwt-free-popover').boundingBox();
  assert.ok(box.y >= 0 && box.y + box.height <= 420, JSON.stringify(box));
  await page.locator('.cwt-free-result-box').scrollIntoViewIfNeeded();
  const result = await page.locator('.cwt-free-result-box').boundingBox();
  assert.ok(result.y < box.y + box.height && result.y + result.height > box.y, JSON.stringify(result));
});

test('redesigned freePopover renders header, direction badge, empty hint, single focus border, theme sync, copy, and close', async t => {
  const page = await fixture(t, composer, false, { uiLang: 'vi', targetLang: 'vi', replyLang: 'ja', popupTheme: 'light', autoTranslate: false });
  await page.evaluate(() => {
    window.copiedText = '';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async text => { window.copiedText = text; } },
    });
    chrome.runtime.sendMessage = (msg, cb) => {
      window.requests.push(msg);
      cb({ ok: true, target: 'ja', translated: '明日確認します。' });
    };
  });

  await page.locator('.cwt-free-btn').click();
  await page.waitForFunction(() => document.querySelector('.cwt-free-popover').matches(':popover-open'));
  assert.equal(await page.locator('.cwt-free-popover').getAttribute('data-cwt-theme'), 'light');
  assert.equal(await page.locator('.cwt-free-title').innerText(), 'Dịch nhanh');
  assert.equal(await page.locator('.cwt-free-lang-select').inputValue(), '');
  assert.equal(await page.locator('.cwt-free-lang-select').evaluate(el => el.options[el.selectedIndex].textContent), 'Tự động');
  assert.equal(await page.locator('.cwt-free-lang-select').evaluate(el => getComputedStyle(el).boxShadow), 'none');
  assert.notEqual(await page.locator('.cwt-free-lang-select').evaluate(el => getComputedStyle(el).backgroundImage), 'none');
  assert.equal(await page.locator('.cwt-free-lang-select').evaluate(el => el.classList.contains('wt-select')), true);
  assert.equal(await page.locator('.cwt-free-source-label').innerText(), 'Văn bản gốc');
  assert.equal(await page.locator('.cwt-free-empty').innerText(), 'Bản dịch sẽ hiện ở đây…');
  assert.equal(await page.locator('.cwt-free-popover .cwt-compose-copy').isDisabled(), true);

  // Đợi sự kiện toggle (bất đồng bộ theo đặc tả Popover API) đưa focus vào ô nhập, rồi kiểm tra không có outline kép
  await page.waitForFunction(() => document.activeElement?.classList.contains('cwt-free-input'));
  const focusStyle = await page.locator('.cwt-free-input').evaluate(el => {
    const s = getComputedStyle(el);
    return { active: document.activeElement === el, outlineStyle: s.outlineStyle, boxShadow: s.boxShadow };
  });
  assert.equal(focusStyle.active, true);
  assert.equal(focusStyle.outlineStyle, 'none');
  assert.notEqual(focusStyle.boxShadow, 'none');

  // Chuyển theme tối trực tiếp
  await page.evaluate(() => window.changeSettings({ popupTheme: { oldValue: 'light', newValue: 'dark' } }));
  assert.equal(await page.locator('.cwt-free-popover').getAttribute('data-cwt-theme'), 'dark');

  // Gõ để dịch -> hiện kết quả, bật nút Sao chép, bấm Sao chép có phản hồi "Đã sao chép"
  await page.locator('.cwt-free-input').fill('Mai tôi xác nhận');
  await page.locator('.cwt-free-result-box[data-state="done"]').waitFor();
  assert.equal(await page.locator('.cwt-free-output').innerText(), '明日確認します。');
  assert.equal(await page.locator('.cwt-free-empty').isVisible(), false);
  const copyBtn = page.locator('.cwt-free-popover .cwt-compose-copy');
  assert.equal(await copyBtn.isDisabled(), false);
  await copyBtn.click();
  assert.equal(await page.evaluate(() => window.copiedText), '明日確認します。');
  assert.equal(await copyBtn.innerText(), 'Đã sao chép');

  // Chọn ngôn ngữ đích khác trực tiếp từ dropdown -> gửi kèm target và dịch lại ngay, không đóng popover
  await page.evaluate(() => {
    chrome.runtime.sendMessage = (msg, cb) => {
      window.requests.push(msg);
      cb({ ok: true, target: msg.target || 'ja', translated: msg.target === 'en' ? 'I will confirm tomorrow.' : '明日確認します。' });
    };
  });
  await page.locator('.cwt-free-lang-select').selectOption('en');
  await page.getByText('I will confirm tomorrow.').waitFor();
  assert.equal(await page.locator('.cwt-free-lang-select').inputValue(), 'en');
  assert.equal(await page.evaluate(() => document.querySelector('.cwt-free-popover').matches(':popover-open')), true);
  assert.deepEqual((await requests(page)).at(-1), { type: 'quick-translate', text: 'Mai tôi xác nhận', target: 'en' });

  // Chọn lại Tự động -> bỏ target cố định và dịch lại theo chiều tự động
  await page.locator('.cwt-free-lang-select').selectOption('');
  await page.getByText('明日確認します。').waitFor();
  assert.deepEqual((await requests(page)).at(-1), { type: 'quick-translate', text: 'Mai tôi xác nhận' });

  // Đóng bằng nút ×
  await page.locator('.cwt-free-close').click();
  await page.waitForFunction(() => !document.querySelector('.cwt-free-popover').matches(':popover-open'));
});

test('draft preview and quick translate display a localized language badge instead of raw language code', async t => {
  const html = `
    <div id="_chatSendArea">
      <div style="display:flex;align-items:center;">
        <div><div><button data-testid="timeline_send-message-button">Send</button></div></div>
      </div>
      <textarea id="_chatText"></textarea>
    </div>
  `;
  const page = await fixture(t, html, false, { uiLang: 'vi', targetLang: 'vi', replyLang: 'ja', autoTranslate: false });
  await page.evaluate(() => {
    chrome.runtime.sendMessage = (msg, cb) => {
      window.requests.push(msg);
      if (msg.type === 'quick-translate') return cb({ ok: true, target: 'ja', translated: 'おはようございます。' });
      return cb({ ok: true, translated: msg.target === 'ja' ? 'ありがとうございます。' : 'Cảm ơn bạn.' });
    };
  });
  await page.locator('#_chatText').fill('Cảm ơn bạn.');
  await page.locator('.cwt-compose-panel[data-state="done"]').waitFor();
  assert.equal(await page.locator('.cwt-compose-panel .cwt-compose-label-text').innerText(), 'Bản dịch');
  assert.equal(await page.locator('.cwt-compose-panel .cwt-lang-badge').innerText(), 'Tiếng Nhật');
  assert.ok(await page.locator('.cwt-compose-panel .cwt-lang-badge').evaluate(el => parseFloat(getComputedStyle(el).fontSize) >= 12));
  assert.doesNotMatch(await page.locator('.cwt-compose-panel .cwt-compose-label').innerText(), /\(ja\)/i);

  // Đổi sang giao diện tiếng Anh -> badge tự chuyển sang "Japanese"
  await page.evaluate(() => window.changeSettings({ uiLang: { oldValue: 'vi', newValue: 'en' } }));
  assert.equal(await page.locator('.cwt-compose-panel .cwt-compose-label-text').innerText(), 'Translation');
  assert.equal(await page.locator('.cwt-compose-panel .cwt-lang-badge').innerText(), 'Japanese');

  // Dịch nhanh cũng hiển thị badge ngôn ngữ trong header
  await page.locator('.cwt-free-btn').click();
  await page.locator('.cwt-free-input').fill('Good morning');
  await page.locator('.cwt-free-result-box[data-state="done"]').waitFor();
  assert.equal(await page.locator('.cwt-free-popover .cwt-compose-label-text').innerText(), 'Translation');
  assert.equal(await page.locator('.cwt-free-lang-select').evaluate(el => el.options[el.selectedIndex].textContent), 'Automatic · Japanese');
  assert.ok(await page.locator('.cwt-free-lang-select').evaluate(el => parseFloat(getComputedStyle(el).fontSize) >= 12));
});

test('turning summaries off hides every summary button at once and turning them on brings them back', async t => {
  const page = await fixture(t, message(1, '予定について確認します。'), false, { showSummary: false });
  const button = page.locator('.cwt-summary-btn');
  await page.locator('.cwt-translate-btn:not(.cwt-summary-btn)').waitFor();
  assert.equal(await button.isVisible(), false);
  await page.evaluate(() => changeSettings({ showSummary: { newValue: true } }));
  assert.equal(await button.isVisible(), true);
  await page.evaluate(() => changeSettings({ showSummary: { newValue: false } }));
  assert.equal(await button.isVisible(), false);
});

test('remounting composer keeps a single beforetoggle listener on freePopover and invalidation disconnects composerResizeObserver', async t => {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  await page.setContent('<!doctype html><base href="https://chat.example.test/">' + composer + message(1, '確認お願いします。'));
  await page.evaluate(() => {
    window.beforeToggleAdds = 0;
    window.resizeDisconnects = 0;
    const origAdd = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (type, ...rest) {
      if (type === 'beforetoggle' && this instanceof HTMLElement && this.classList?.contains('cwt-free-popover')) {
        window.beforeToggleAdds++;
      }
      return origAdd.call(this, type, ...rest);
    };
    const origDisconnect = ResizeObserver.prototype.disconnect;
    ResizeObserver.prototype.disconnect = function (...args) {
      window.resizeDisconnects++;
      return origDisconnect.apply(this, args);
    };
    window.chrome = {
      storage: { sync: { get: (d, cb) => cb({ ...d, autoConsent: 'auto', engine: 'openai', autoTranslate: false, uiLang: 'vi' }) }, onChanged: { addListener() {} } },
      i18n: { getUILanguage: () => 'vi' },
      runtime: { sendMessage(_msg, cb) { cb({ ok: true, translated: 'ok' }); } },
    };
  });
  await page.addStyleTag({ path: path.resolve(__dirname, '../dropdown.css') });
  await page.addStyleTag({ path: path.resolve(__dirname, '../content.css') });
  await page.addScriptTag({ path: path.resolve(__dirname, '../i18n.js') });
  await page.addScriptTag({ path: path.resolve(__dirname, '../content.js') });

  await page.locator('.cwt-free-btn').waitFor();
  // Giả lập Chatwork remount thanh soạn tin 3 lần khi đổi phòng
  for (let i = 0; i < 3; i++) {
    await page.evaluate(html => {
      document.getElementById('_chatSendArea').remove();
      document.body.insertAdjacentHTML('beforeend', html);
    }, composer);
    await page.locator('.cwt-free-btn').waitFor();
  }
  assert.equal(await page.evaluate(() => window.beforeToggleAdds), 1);

  // Mở popover sau khi remount phải định vị theo nút mới
  await page.locator('.cwt-free-btn').click();
  await page.waitForFunction(() => document.querySelector('.cwt-free-popover').matches(':popover-open'));
  const hasPosition = await page.evaluate(() => {
    const pop = document.querySelector('.cwt-free-popover');
    return Boolean(pop.style.bottom && pop.style.right);
  });
  assert.equal(hasPosition, true);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.cwt-free-popover').matches(':popover-open'));

  // Context invalidated phải ngắt composerResizeObserver
  const beforeDisconnects = await page.evaluate(() => window.resizeDisconnects);
  await page.evaluate(() => {
    chrome.runtime.sendMessage = () => { throw new Error('Extension context invalidated.'); };
  });
  await translateButton(page).click();
  await page.waitForFunction(n => window.resizeDisconnects > n, beforeDisconnects);
});

test('TC-CACHE-009: cached auto-translations skip rate-limit drain delay while uncached calls retain spacing', async t => {
  const runBatch = async (count, cachedFlag) => {
    const html = Array.from({ length: count }, (_, i) => message(i + 1, `確認お願いします ${i + 1}。`)).join('');
    const page = await browser.newPage();
    try {
      await page.setContent('<!doctype html><base href="https://chat.example.test/">' + html);
      await page.evaluate(isCached => {
        window.chrome = {
          i18n: { getUILanguage: () => 'vi' },
          storage: {
            sync: { get: (d, cb) => cb({ ...d, autoConsent: 'auto', uiLang: 'vi', targetLang: 'vi', engine: 'zai', autoTranslate: true }) },
            onChanged: { addListener() {} },
          },
          runtime: {
            sendMessage(msg, cb) {
              cb(isCached ? { ok: true, translated: `Đã dịch: ${msg.text}`, cached: true } : { ok: true, translated: `Đã dịch: ${msg.text}` });
            },
          },
        };
      }, cachedFlag);
      await page.addStyleTag({ path: path.resolve(__dirname, '../dropdown.css') });
      await page.addStyleTag({ path: path.resolve(__dirname, '../content.css') });
      await page.addScriptTag({ path: path.resolve(__dirname, '../i18n.js') });
      const started = Date.now();
      await page.addScriptTag({ path: path.resolve(__dirname, '../content.js') });
      await page.waitForFunction(n => document.querySelectorAll('.cwt-translated-text').length === n, count);
      return Date.now() - started;
    } finally {
      await page.close();
    }
  };
  // 4 tin từ cache phải hiện tức thì (< 600ms); 3 tin chưa cache phải giữ nhịp 500ms (>= 900ms).
  const cachedMs = await runBatch(4, true);
  assert.ok(cachedMs < 600, `cached auto-translate took ${cachedMs}ms instead of skipping 500ms gaps`);
  const uncachedMs = await runBatch(3, false);
  assert.ok(uncachedMs >= 900, `uncached auto-translate took ${uncachedMs}ms instead of keeping 500ms rate-limit gap`);
});

test('translated message renders flat and flush-left without border-left while keeping summary and quote intact', async t => {
  const html = `
    <style>
      .cw-msg { padding: 12px 16px; font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
      .cw-body { padding-left: 44px; }
      .cw-name { margin: 0 0 2px; font-size: 13px; font-weight: 700; }
      .cw-pre { margin: 0; padding: 0; font-size: 14px; line-height: 1.5; font-family: inherit; }
      .quoteText { border-left: 2px solid #999; padding-left: 8px; }
    </style>
    <div class="_message cw-msg" data-mid="1">
      <div class="cw-body">
        <p class="cw-name">Nguyen Van A</p>
        <pre class="cw-pre"><span class="_replyMessage chatTimeLineReply" data-mid="99">RE</span><span>Tanakaさん</span>
お疲れさまです。
進捗をご共有します。
<div class="quoteText">元の引用テキスト</div></pre>
      </div>
    </div>`;
  const page = await fixture(t, html);
  await translateButton(page).click();
  await page.locator('.cwt-translated-text').waitFor();
  await summarize(page, 1);
  await page.locator('.cwt-summary-text').waitFor();

  const style = await page.evaluate(() => {
    const name = document.querySelector('.cw-name');
    const tr = document.querySelector('.cwt-translated-text');
    const sum = document.querySelector('.cwt-summary-text');
    const quote = document.querySelector('.quoteText');
    const trStyle = getComputedStyle(tr);
    const sumStyle = getComputedStyle(sum);
    return {
      borderLeftWidth: trStyle.borderLeftWidth,
      borderLeftStyle: trStyle.borderLeftStyle,
      paddingLeft: trStyle.paddingLeft,
      marginTop: trStyle.marginTop,
      leftDelta: Math.abs(tr.getBoundingClientRect().left - name.getBoundingClientRect().left),
      summaryBorderLeftWidth: sumStyle.borderLeftWidth,
      quoteExists: !!quote,
    };
  });
  assert.equal(style.borderLeftWidth, '0px');
  assert.equal(style.borderLeftStyle, 'none');
  assert.equal(style.paddingLeft, '0px');
  assert.equal(style.marginTop, '0px');
  assert.ok(style.leftDelta < 0.5, `expected flush-left alignment with sender name, delta=${style.leftDelta}`);
  assert.equal(style.summaryBorderLeftWidth, '3px');
  assert.equal(style.quoteExists, true);
});


// ===== Xin đồng ý trước khi tự gửi =====
// Background thật chặn yêu cầu không có manual; ở đây giả lập đúng phần trả lời của nó.
async function consentPage(t, extra = {}) {
  const page = await fixture(t, room(from(200, 1, '確認お願いします。') + from(200, 2, '明日送ります。')), true, { ...ON, autoConsent: '', targetLang: 'vi', replyLang: 'ja', ...extra });
  await page.evaluate(() => {
    const saved = [];
    window.saved = saved;
    chrome.storage.sync.set = async patch => {
      saved.push(patch);
      window.changeSettings(Object.fromEntries(Object.entries(patch).map(([key, newValue]) => [key, { newValue }])));
    };
  });
  return page;
}
const cardShown = page => page.locator('.cwt-consent').waitFor();
const automatic = async page => (await requests(page)).filter(r => r.type === 'suggest' || (r.type === 'translate' && !r.manual));

test('before an answer nothing is sent automatically, typing included, and the question never takes focus', async t => {
  const page = await consentPage(t);
  await cardShown(page);
  await page.locator('#_chatText').fill('Bản nháp riêng tư');
  await settle(page);
  assert.deepEqual(await automatic(page), []);
  assert.equal(await page.evaluate(() => document.activeElement.id), '_chatText');
  const card = page.locator('.cwt-consent');
  assert.equal(await card.locator('.consent-what').textContent(), 'tin đã tải trong phòng bạn mở, bản nháp khi bạn gõ.');
  assert.equal(await card.locator('.consent-who').textContent(), 'Google Translate');
  assert.equal(await card.locator('.consent-privacy').getAttribute('href'), 'https://github.com/xtieume/worktrans/blob/main/README.md#quyền-riêng-tư');
  const looks = await card.locator('.cwt-consent-choices button').evaluateAll(all => all.map(el => {
    const css = getComputedStyle(el);
    return [el.offsetWidth, el.offsetHeight, css.color, css.backgroundColor, css.borderColor, css.fontWeight].join();
  }));
  assert.equal(looks[0], looks[1]);

  // Đổi công cụ và ngôn ngữ ở nơi khác thì câu hỏi cập nhật theo.
  await page.evaluate(() => {
    window.info = { ok: true, engine: 'Gemini', sends: ['sendsMessages', 'sendsDraft', 'sendsOthers'] };
    window.changeSettings({ engine: { newValue: 'gemini' }, uiLang: { newValue: 'ja' } });
  });
  await card.locator('.consent-who', { hasText: 'Gemini' }).waitFor();
  assert.equal(await card.locator('.consent-why').textContent(), '翻訳と返信候補の作成のため。');
  assert.match(await card.locator('.consent-privacy').getAttribute('href'), /README\.ja\.md/);
  // Toast không đẩy câu hỏi ra ngoài.
  await page.evaluate(() => { for (let i = 0; i < 5; i++) document.querySelector('.cwt-send-btn').click(); });
  assert.equal(await card.count(), 1);
});

test('turning it on starts automatic translation and suggestions at once', async t => {
  const page = await consentPage(t);
  await cardShown(page);
  await page.locator('.cwt-consent-choices button').first().focus();
  await page.keyboard.press('Enter');
  await page.locator('.cwt-consent').waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => window.saved), [{ autoConsent: 'auto', autoTranslate: true }]);
  await page.waitForFunction(() => document.querySelectorAll('.cwt-translated-text').length === 2);
  await page.locator('.cwt-reply').first().waitFor();
  await page.locator('#_chatText').fill('Chào');
  await page.locator('.cwt-compose-panel[data-state="done"]').waitFor();

  // Rút lại ở popup: bản nháp đang chờ không được gửi, và bật lại thì tin mới vẫn dịch được.
  await page.evaluate(() => {
    window.sentMessages = [];
    document.querySelector('[data-testid="timeline_send-message-button"]').addEventListener('click', () => window.sentMessages.push(document.getElementById('_chatText').value));
  });
  await page.evaluate(() => chrome.storage.sync.set({ autoConsent: 'manual' }));
  await page.locator('.cwt-send-btn').click(); // nháp đã dịch từ trước, nhưng khung xem trước vừa đóng
  await page.locator('.cwt-compose-panel[data-state="done"]').waitFor();
  assert.deepEqual(await page.evaluate(() => window.sentMessages), []);
  await page.locator('#_chatText').fill('Chưa muốn gửi');
  const count = (await automatic(page)).length;
  await page.evaluate(html => document.getElementById('room').insertAdjacentHTML('beforeend', html), from(200, 3, '新しいメッセージ。'));
  await settle(page);
  assert.equal((await automatic(page)).length, count);
  assert.equal(await page.locator('.cwt-replies').count(), 0);
  assert.equal(await page.locator('.cwt-consent').count(), 0); // đã trả lời thì không hỏi lại
  await page.evaluate(() => window.changeSettings({ engine: { newValue: 'gemini' } })); // bản dịch cũ được gỡ, bật lại thì dịch lại
  await page.waitForFunction(() => !document.querySelector('._message[data-cwt-state="translated"]'));
  await page.evaluate(() => chrome.storage.sync.set({ autoConsent: 'auto' }));
  await page.waitForFunction(() => document.querySelectorAll('._message[data-cwt-state="translated"]').length === 3);
});

for (const how of ['button', 'close', 'Escape']) {
  test(`choosing not to send automatically (${how}) keeps manual buttons working`, async t => {
    const page = await consentPage(t);
    await cardShown(page);
    if (how === 'button') await page.locator('.cwt-consent-choices button').nth(1).click();
    else if (how === 'close') await page.locator('.cwt-consent .cwt-toast-close').click();
    else {
      await page.locator('.cwt-consent .cwt-toast-close').focus();
      await page.keyboard.press('Escape');
    }
    await page.locator('.cwt-consent').waitFor({ state: 'detached' });
    assert.deepEqual(await page.evaluate(() => window.saved), [{ autoConsent: 'manual' }]);
    await page.locator('[data-mid="1"] .cwt-translate-btn').first().click();
    await page.locator('[data-mid="1"] .cwt-translated-text').waitFor();
    await summarize(page, 1);

    // Đổi công cụ thì bản dịch cũ được gỡ xuống chứ không tự gửi lại tới nơi mới.
    await page.evaluate(() => window.changeSettings({ engine: { newValue: 'openai' } }));
    assert.equal(await page.locator('[data-mid="1"] .cwt-translated-text').isVisible(), false);

    // Gửi bản dịch: lần bấm đầu chỉ dịch để xem trước, lần sau mới gửi.
    await page.evaluate(() => {
      window.sentMessages = [];
      document.querySelector('[data-testid="timeline_send-message-button"]').addEventListener('click', () => window.sentMessages.push(document.getElementById('_chatText').value));
    });
    await page.locator('#_chatText').fill('Chào');
    await settle(page);
    assert.deepEqual(await automatic(page), []);
    await page.locator('.cwt-send-btn').click();
    await page.locator('.cwt-compose-panel[data-state="done"]').waitFor();
    await page.locator('.cwt-toast', { hasText: 'lần nữa để gửi' }).waitFor();
    assert.deepEqual(await page.evaluate(() => window.sentMessages), []);
    await page.locator('.cwt-send-btn').click();
    await page.waitForFunction(() => window.sentMessages.length === 1);
    assert.deepEqual(await page.evaluate(() => window.sentMessages), ['translated']);
    assert.deepEqual(await automatic(page), []);
  });
}

test('the question fits a narrow, short window with readable contrast in every language and theme', async t => {
  for (const uiLang of ['vi', 'en', 'ja']) {
    for (const popupTheme of ['light', 'dark']) {
      const page = await consentPage(t, { uiLang, popupTheme });
      await page.setViewportSize({ width: 320, height: 360 });
      await cardShown(page);
      const bad = await page.evaluate(() => {
        const card = document.querySelector('.cwt-consent');
        const box = card.getBoundingClientRect();
        const list = box.left < 0 || box.right > innerWidth || box.bottom > innerHeight || card.scrollWidth > card.clientWidth ? ['card'] : [];
        const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const rgb = s => s.match(/[\d.]+/g).map(Number);
        for (const el of card.querySelectorAll('strong, dt, dd, p, a, button')) {
          if (parseFloat(getComputedStyle(el).fontSize) < 12) list.push('small');
          let bg = el;
          while ((rgb(getComputedStyle(bg).backgroundColor)[3] ?? 1) === 0) bg = bg.parentElement;
          const [a, b] = [el, bg].map((x, i) => lum(rgb(getComputedStyle(x)[i ? 'backgroundColor' : 'color']).slice(0, 3)));
          if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 4.5) list.push(el.textContent);
        }
        return list;
      });
      assert.deepEqual(bad, [], `${uiLang} ${popupTheme}`);
    }
  }
});
