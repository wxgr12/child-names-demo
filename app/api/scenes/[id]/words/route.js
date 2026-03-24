import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

// 加载词库
const wordBanks = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'wordBanks.json'), 'utf-8'));

// 获取特定场景的词库
export async function GET(request, { params }) {
  const scene = wordBanks.scenes.find(s => s.id === params.id);

  if (!scene) {
    return NextResponse.json({ code: 404, msg: '场景不存在' }, { status: 404 });
  }

  return NextResponse.json({ code: 200, data: scene.words });
}
