const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const https = require('https');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// 加载词库
const wordBanks = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'wordBanks.json'), 'utf-8'));

// API 密钥（从环境变量获取）
const API_KEY = process.env.NANO_BANANA_API_KEY;

// 1. 获取所有场景列表
app.get('/api/scenes', (req, res) => {
  const scenes = wordBanks.scenes.map(scene => ({
    id: scene.id,
    name: scene.name
  }));
  res.json({ code: 200, data: scenes });
});

// 2. 获取特定场景的词库
app.get('/api/scenes/:id/words', (req, res) => {
  const scene = wordBanks.scenes.find(s => s.id === req.params.id);
  if (!scene) {
    return res.status(404).json({ code: 404, msg: '场景不存在' });
  }
  res.json({ code: 200, data: scene.words });
});

// 3. 生成提示词
app.post('/api/generate-prompt', (req, res) => {
  const { sceneId, title } = req.body;

  const scene = wordBanks.scenes.find(s => s.id === sceneId);
  if (!scene) {
    return res.status(404).json({ code: 404, msg: '场景不存在' });
  }

  // 整理词汇
  const coreWords = scene.words.core.map(w => `${w.pinyin} ${w.word}`).join(', ');
  const itemWords = scene.words.items.map(w => `${w.pinyin} ${w.word}`).join(', ');
  const envWords = scene.words.environment.map(w => `${w.pinyin} ${w.word}`).join(', ');

  // 生成提示词
  const prompt = `请生成一张儿童识字小报《${title}》，竖版 A4，学习小报版式，适合 5–9 岁孩子 认字与看图识物。

# 一、小报标题区（顶部）

**顶部居中大标题**：《${title}》
* **风格**：识字小报 / 儿童学习报感
* **文本要求**：大字、醒目、卡通手写体、彩色描边
* **装饰**：周围添加与 ${scene.name} 相关的贴纸风装饰，颜色鲜艳

# 二、小报主体（中间主画面）

画面中心是一幅 **卡通插画风的「${scene.name}」场景**：
* **整体气氛**：明亮、温暖、积极
* **构图**：物体边界清晰，方便对应文字，不要过于拥挤。

**场景分区与核心内容**
1.  **核心区域 A（主要对象）**：表现 ${scene.name} 的核心活动。
2.  **核心区域 B（配套设施）**：展示相关的工具或物品。
3.  **核心区域 C（环境背景）**：体现环境特征（如墙面、指示牌等）。

**主题人物**
* **角色**：1 位可爱卡通人物（职业/身份：与 ${scene.name} 匹配）。
* **动作**：正在进行与场景相关的自然互动。

# 三、必画物体与识字清单（Generated Content）

**请务必在画面中清晰绘制以下物体，并为其预留贴标签的位置：**

**1. 核心角色与设施：**
${coreWords}

**2. 常见物品/工具：**
${itemWords}

**3. 环境与装饰：**
${envWords}

*(注意：画面中的物体数量不限于此，但以上列表必须作为重点描绘对象)*

# 四、识字标注规则

对上述清单中的物体，贴上中文识字标签：
* **格式**：两行制（第一行拼音带声调，第二行简体汉字）。
* **样式**：彩色小贴纸风格，白底黑字或深色字，清晰可读。
* **排版**：标签靠近对应的物体，不遮挡主体。

# 五、画风参数
* **风格**：儿童绘本风 + 识字小报风
* **色彩**：高饱和、明快、温暖 (High Saturation, Warm Tone)
* **质量**：8k resolution, high detail, vector illustration style, clean lines.`;

  res.json({ code: 200, data: { prompt } });
});

// 4. 创建图像生成任务
app.post('/api/generate-image', async (req, res) => {
  const { prompt } = req.body;

  if (!prompt) {
    return res.status(400).json({ code: 400, msg: '请提供提示词' });
  }

  if (!API_KEY) {
    return res.status(500).json({ code: 500, msg: 'API密钥未配置' });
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
      res.json({ code: 200, data: { taskId: result.data.taskId } });
    } else {
      res.status(500).json({ code: result.code, msg: result.msg || '创建任务失败' });
    }
  } catch (error) {
    console.error('创建任务失败:', error);
    res.status(500).json({ code: 500, msg: '创建任务失败: ' + error.message });
  }
});

// 5. 查询任务状态
app.get('/api/task/:taskId', async (req, res) => {
  const { taskId } = req.params;

  if (!API_KEY) {
    return res.status(500).json({ code: 500, msg: 'API密钥未配置' });
  }

  try {
    const response = await fetch(`https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${taskId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${API_KEY}`
      }
    });

    const result = await response.json();

    if (result.code === 200) {
      let imageUrl = null;
      if (result.data.state === 'success' && result.data.resultJson) {
        const resultData = JSON.parse(result.data.resultJson);
        imageUrl = resultData.resultUrls ? resultData.resultUrls[0] : null;
      }

      res.json({
        code: 200,
        data: {
          taskId: result.data.taskId,
          state: result.data.state,
          imageUrl: imageUrl,
          failMsg: result.data.failMsg
        }
      });
    } else {
      res.status(500).json({ code: result.code, msg: result.msg || '查询任务失败' });
    }
  } catch (error) {
    console.error('查询任务失败:', error);
    res.status(500).json({ code: 500, msg: '查询任务失败: ' + error.message });
  }
});

app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
});
