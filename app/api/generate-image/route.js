import { NextResponse } from 'next/server';

// API 密钥（从环境变量获取）
const API_KEY = process.env.NANO_BANANA_API_KEY;

// 创建图像生成任务
export async function POST(request) {
  const { prompt } = await request.json();

  if (!prompt) {
    return NextResponse.json({ code: 400, msg: '请提供提示词' }, { status: 400 });
  }

  if (!API_KEY) {
    return NextResponse.json({ code: 500, msg: 'API密钥未配置，请在环境变量中设置 NANO_BANANA_API_KEY' }, { status: 500 });
  }

  try {
    const requestData = {
      model: 'nano-banana-pro',
      input: {
        prompt: prompt,
        image_input: [],
        aspect_ratio: '3:4',
        resolution: '2K',
        output_format: 'png'
      }
    };

    const response = await fetch('https://api.kie.ai/api/v1/jobs/createTask', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`
      },
      body: JSON.stringify(requestData)
    });

    const result = await response.json();

    if (result.code === 200) {
      return NextResponse.json({ code: 200, data: { taskId: result.data.taskId } });
    } else {
      return NextResponse.json({ code: result.code, msg: result.msg || '创建任务失败' }, { status: 500 });
    }
  } catch (error) {
    console.error('创建任务失败:', error);
    return NextResponse.json({ code: 500, msg: '创建任务失败: ' + error.message }, { status: 500 });
  }
}
