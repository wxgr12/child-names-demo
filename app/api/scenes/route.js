import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

// 加载词库
const wordBanks = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'wordBanks.json'), 'utf-8'));

// 获取所有场景列表
export async function GET() {
  const scenes = wordBanks.scenes.map(scene => ({
    id: scene.id,
    name: scene.name
  }));
  return NextResponse.json({ code: 200, data: scenes });
}
