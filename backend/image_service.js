const fs = require('fs');
const path = require('path');

const BASE_URL = 'https://api-inference.modelscope.cn';
const MODEL = 'Tongyi-MAI/Z-Image-Turbo';

function modelScopeKey() {
  if (process.env.MODELSCOPE_API_KEY) return process.env.MODELSCOPE_API_KEY.trim();
  const locations = [
    '/app/secrets/modelscope_api_key.txt',
    path.join(__dirname, '..', 'secrets', 'modelscope_api_key.txt'),
  ];
  for (const file of locations) {
    try {
      const key = fs.readFileSync(file, 'utf8').trim();
      if (key) return key;
    } catch (e) { /* ignore */ }
  }
  return '';
}

function coursePrompt(course, detail = '') {
  const subject = String(detail || '').trim() || 'an open book with a sparkling star and friendly learning symbols';
  return [
    `Square 1:1 flat illustration icon of ${subject}.`,
    'Cute simple rounded shapes, thick dark-purple outlines, lavender and pale-yellow accents, pure white background, one centered subject with generous whitespace.',
    'Pure visual artwork only. Absolutely no written language, no Chinese characters, no words, no letters, no numbers, no captions, no labels, no logo, no watermark, no typography, no border. Do not render any text from this prompt.',
  ].join('\n');
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function responseJson(response) {
  const text = await response.text();
  let data = {};
  try { data = JSON.parse(text); } catch (e) { /* ignore */ }
  if (!response.ok) throw new Error(data.error || data.message || `魔塔接口请求失败 (${response.status})`);
  return data;
}

function imageExtension(buffer, contentType) {
  if (contentType.includes('png') || (buffer[0] === 0x89 && buffer[1] === 0x50)) return '.png';
  if (contentType.includes('jpeg') || contentType.includes('jpg') || (buffer[0] === 0xff && buffer[1] === 0xd8)) return '.jpg';
  if (contentType.includes('webp') || buffer.subarray(8, 12).toString() === 'WEBP') return '.webp';
  return '';
}

async function generateCourseImage(course, detail, uploadsDir) {
  const apiKey = modelScopeKey();
  if (!apiKey) throw new Error('未配置魔塔 ModelScope API Key');
  const headers = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' };
  const created = await fetch(`${BASE_URL}/v1/images/generations`, {
    method: 'POST',
    headers: { ...headers, 'X-ModelScope-Async-Mode': 'true' },
    body: JSON.stringify({ model: MODEL, prompt: coursePrompt(course, detail), size: '1024x1024' }),
    signal: AbortSignal.timeout(30000),
  });
  const task = await responseJson(created);
  if (!task.task_id) throw new Error('魔塔未返回图片任务 ID');

  let outputUrl = '';
  const deadline = Date.now() + 120000;
  while (Date.now() < deadline) {
    const result = await fetch(`${BASE_URL}/v1/tasks/${task.task_id}`, {
      headers: { ...headers, 'X-ModelScope-Task-Type': 'image_generation' },
      signal: AbortSignal.timeout(30000),
    });
    const data = await responseJson(result);
    if (data.task_status === 'SUCCEED') {
      outputUrl = data.output_images?.[0] || '';
      break;
    }
    if (data.task_status === 'FAILED') throw new Error(data.error || '魔塔图片生成失败');
    await sleep(3000);
  }
  if (!outputUrl) throw new Error('魔塔图片生成超时，请稍后重试');

  const imageResponse = await fetch(outputUrl, { signal: AbortSignal.timeout(30000) });
  if (!imageResponse.ok) throw new Error(`下载生成图片失败 (${imageResponse.status})`);
  const buffer = Buffer.from(await imageResponse.arrayBuffer());
  if (buffer.length > 10 * 1024 * 1024) throw new Error('生成图片超过 10MB，无法保存');
  const ext = imageExtension(buffer, imageResponse.headers.get('content-type') || '');
  if (!ext) throw new Error('魔塔返回了不支持的图片格式');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const filename = `course-${course.id}-${Date.now()}${ext}`;
  fs.writeFileSync(path.join(uploadsDir, filename), buffer);
  return `/uploads/${filename}`;
}

module.exports = { generateCourseImage, coursePrompt };
