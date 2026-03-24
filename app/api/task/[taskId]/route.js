import { NextResponse } from 'next/server';

// API 密钥（从环境变量获取）
const API_KEY = process.env.NANO_BANANA_API_KEY;

// 查询任务状态
export async function GET(request, { params }) {
  const { taskId } = params;

  if (!API_KEY) {
    return NextResponse.json({ code: 500, msg: 'API密钥未配置' }, { status: 500 });
  }

  try {
    // 添加时间戳防止缓存
    const url = `https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${taskId}&_t=${Date.now()}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${API_KEY}`
      },
      cache: 'no-store',
      next: { revalidate: 0 }
    });

    const result = await response.json();

    if (result.code === 200) {
      let imageUrl = null;
      // 调试：打印完整的返回数据
      console.log('=== 任务查询结果 ===');
      console.log('state:', result.data.state);
      console.log('resultJson:', result.data.resultJson);
      console.log('full data:', JSON.stringify(result.data, null, 2));

      // kie.ai API 返回的状态可能是 'success' 或 'ok'
      const isSuccess = result.data.state === 'success' || result.data.state === 'ok';
      if (isSuccess && result.data.resultJson) {
        try {
          const resultData = JSON.parse(result.data.resultJson);
          console.log('解析后的 resultData:', resultData);
          // 尝试多种可能的字段名
          imageUrl = resultData.resultUrls?.[0] || resultData.resultUrl || resultData.url || resultData.imageUrl || null;
          console.log('提取的 imageUrl:', imageUrl);
        } catch (e) {
          console.error('解析 resultJson 失败:', e);
        }
      }

      const jsonResponse = NextResponse.json({
        code: 200,
        data: {
          taskId: result.data.taskId,
          state: result.data.state,
          imageUrl: imageUrl,
          failMsg: result.data.failMsg,
          // 调试：返回原始数据
          _debug: {
            resultJson: result.data.resultJson
          }
        }
      });
      // 禁用缓存
      jsonResponse.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      jsonResponse.headers.set('Pragma', 'no-cache');
      jsonResponse.headers.set('Expires', '0');
      return jsonResponse;
    } else {
      return NextResponse.json({ code: result.code, msg: result.msg || '查询任务失败' }, { status: 500 });
    }
  } catch (error) {
    console.error('查询任务失败:', error);
    return NextResponse.json({ code: 500, msg: '查询任务失败: ' + error.message }, { status: 500 });
  }
}
