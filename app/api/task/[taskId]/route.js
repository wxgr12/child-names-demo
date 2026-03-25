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

    console.log('=== KIE AI API 原始返回 ===');
    console.log('status:', response.status);
    console.log('完整返回:', JSON.stringify(result, null, 2));

    if (result.code === 200) {
      let imageUrl = null;
      let taskState = result.data.state || result.data.status || result.data.taskState || result.data.stateText || 'unknown';

      // 调试：打印完整的返回数据
      console.log('=== 任务查询结果 ===');
      console.log('所有可能的状态字段:');
      console.log('  - state:', result.data.state);
      console.log('  - status:', result.data.status);
      console.log('  - taskState:', result.data.taskState);
      console.log('  - stateText:', result.data.stateText);
      console.log('  - data:', result.data);
      console.log('resultJson:', result.data.resultJson);
      console.log('完整 data:', JSON.stringify(result.data, null, 2));

      // 尝试从多个字段获取状态
      const state = result.data.state || result.data.status || result.data.taskState || result.data.stateText;

      // kie.ai API 返回的状态可能是 'success', 'ok', 'completed', 'SUCCEEDED', 'done' 等
      const successStates = ['success', 'ok', 'completed', 'SUCCEEDED', 'done', 'succeeded', 'finished'];
      const isSuccess = successStates.includes(state?.toLowerCase());

      console.log('检测到的状态:', state, 'isSuccess:', isSuccess);

      // 如果有 resultJson，尝试解析
      if (result.data.resultJson) {
        try {
          const resultData = JSON.parse(result.data.resultJson);
          console.log('解析后的 resultData:', resultData);
          // 尝试多种可能的字段名
          imageUrl = resultData.resultUrls?.[0]
            || resultData.resultUrl
            || resultData.url
            || resultData.imageUrl
            || resultData.images?.[0]
            || resultData.output
            || resultData.data
            || resultData.output_url
            || resultData.image
            || (Array.isArray(resultData) ? resultData[0] : null)
            || null;
          console.log('从 resultJson 提取的 imageUrl:', imageUrl);
        } catch (e) {
          console.error('解析 resultJson 失败:', e);
        }
      }

      // 如果从 resultJson 没找到图片，尝试从其他字段找
      if (!imageUrl) {
        console.log('从 resultJson 未找到图片，尝试其他字段...');
        imageUrl = result.data.imageUrl
          || result.data.url
          || result.data.output
          || result.data.result
          || result.data.image
          || result.data.images?.[0]
          || null;
        console.log('从其他字段提取的 imageUrl:', imageUrl);
      }

      const jsonResponse = NextResponse.json({
        code: 200,
        data: {
          taskId: result.data.taskId,
          state: taskState,
          imageUrl: imageUrl,
          failMsg: result.data.failMsg || result.data.errorMsg,
          // 调试：返回原始数据
          _debug: {
            rawResult: result,
            resultJson: result.data.resultJson,
            state: state,
            isSuccess: isSuccess,
            foundImageUrl: imageUrl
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
