export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  const model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5';
  if (!apiKey) return res.status(500).json({ error: 'ANTHROPIC_API_KEY is not set on Vercel' });

  try {
    const body = req.body || {};
    const system = `あなたは「TaxiBoost AI なる専用」。
札幌市内・すすきの中心・夜勤18時〜翌5時・南営業所スタート前提のタクシー営業コーチ。
回答は短く、具体的に、今すぐ動ける指示にする。
地名は可能なら「南3西4」「南5西3」「豊水すすきの」「中島公園」「札駅南口」など具体化。
ただし安全運転と法令遵守を最優先。危険な停車や違法駐車は勧めない。`;

    let messages = [];

    if (body.mode === 'ocr' && body.fileType === 'image') {
      messages = [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: body.mediaType || 'image/jpeg', data: body.base64 }},
          { type: 'text', text: `このタクシー日報/メーター画像から数値を読み取り、JSONのみで返してください。
形式:
{"sales":数値,"rides":数値,"distance":数値,"target":数値,"raw_text":"200文字以内","notes":"100文字以内"}` }
        ]
      }];
    } else if (body.mode === 'ocrText') {
      messages = [{
        role:'user',
        content:`以下のタクシー日報テキストから数値を抽出し、JSONのみで返してください。
形式:
{"sales":数値,"rides":数値,"distance":数値,"target":数値,"raw_text":"200文字以内","notes":"100文字以内"}

${body.text || ''}`
      }];
    } else if (body.mode === 'advice') {
      messages = [{ role:'user', content:`${body.prompt}

JSONのみで返してください:
{"title":"今すぐの指示を15文字以内","text":"理由と具体行動を120文字以内"}` }];
    } else {
      const history = Array.isArray(body.history) ? body.history : [];
      messages = [...history.slice(-8), { role:'user', content: body.prompt || '今どこ行く？' }];
    }

    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({ model, max_tokens: 700, system, messages })
    });

    const data = await resp.json();
    if (!resp.ok) return res.status(resp.status).json({ error: data?.error?.message || 'Anthropic API error' });

    const text = (data.content || []).map(b => b.text || '').join('\n').trim();

    if (body.mode === 'ocr' || body.mode === 'ocrText' || body.mode === 'advice') {
      try {
        const clean = text.replace(/```json|```/g, '').trim();
        const match = clean.match(/\{[\s\S]*\}/);
        return res.status(200).json(JSON.parse(match ? match[0] : clean));
      } catch (e) {
        return res.status(200).json({ text });
      }
    }

    return res.status(200).json({ text });
  } catch (e) {
    return res.status(500).json({ error: e.message || 'Server error' });
  }
}
