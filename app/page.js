'use client';

import { useState, useEffect } from 'react';
import './globals.css';

const CORRECT_PASSWORD = process.env.NEXT_PUBLIC_ACCESS_PASSWORD;
const SCENE_ICONS = {
  supermarket: '🛒',
  hospital: '🏥',
  park: '🌳',
  restaurant: '🍽️',
  school: '🏫'
};

export default function Home() {
  const [scenes, setScenes] = useState([]);
  const [selectedScene, setSelectedScene] = useState('');
  const [title, setTitle] = useState('');
  const [words, setWords] = useState(null);
  const [prompt, setPrompt] = useState('');
  const [taskId, setTaskId] = useState(null);
  const [imageUrl, setImageUrl] = useState(null);
  const [status, setStatus] = useState(''); // '', 'generating', 'success', 'error'
  const [errorMsg, setErrorMsg] = useState('');
  const [showPrompt, setShowPrompt] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');

  // 检查是否已验证过
  useEffect(() => {
    const saved = localStorage.getItem('authenticated');
    if (saved === 'true') {
      setIsAuthenticated(true);
    }
  }, []);

  // 验证密码
  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    if (password === CORRECT_PASSWORD) {
      setIsAuthenticated(true);
      localStorage.setItem('authenticated', 'true');
    } else {
      alert('密码错误，请重试');
    }
  };

  // 退出登录
  const handleLogout = () => {
    setIsAuthenticated(false);
    localStorage.removeItem('authenticated');
  };

  // 获取场景列表
  useEffect(() => {
    fetch('/api/scenes')
      .then(res => res.json())
      .then(data => {
        if (data.code === 200) {
          setScenes(data.data);
          if (data.data.length > 0) {
            setSelectedScene(data.data[0].id);
          }
        }
      })
      .catch(err => console.error('获取场景失败:', err));
  }, []);

  // 获取场景词库
  useEffect(() => {
    if (selectedScene) {
      fetch(`/api/scenes/${selectedScene}/words`)
        .then(res => res.json())
        .then(data => {
          if (data.code === 200) {
            setWords(data.data);
          }
        })
        .catch(err => console.error('获取词库失败:', err));
    }
  }, [selectedScene]);

  // 生成提示词
  const handleGeneratePrompt = async () => {
    if (!selectedScene || !title) {
      setErrorMsg('请选择场景并输入标题');
      return;
    }

    setErrorMsg('');
    try {
      const res = await fetch('/api/generate-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sceneId: selectedScene, title })
      });
      const data = await res.json();
      if (data.code === 200) {
        setPrompt(data.data.prompt);
      } else {
        setErrorMsg(data.msg || '生成提示词失败');
      }
    } catch (err) {
      setErrorMsg('生成提示词失败: ' + err.message);
    }
  };

  // 生成图片
  const handleGenerateImage = async () => {
 
    
  if (!prompt) {
      setErrorMsg('请先生成提示词');
      return;
    }

    setErrorMsg('');
    setStatus('generating');
    setImageUrl(null);

    try {
      const res = await fetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt })
      });
      const data = await res.json();

      if (data.code === 200) {
        setTaskId(data.data.taskId);
        pollTaskStatus(data.data.taskId);
      } else {
        setStatus('error');
        setErrorMsg(data.msg || '创建生成任务失败');
      }
    } catch (err) {
      setStatus('error');
      setErrorMsg('创建生成任务失败: ' + err.message);
    }
  };

  // 轮询任务状态
  const pollTaskStatus = (tid) => {
    let pollCount = 0;
    const maxPolls = 200; // 最多轮询200次
    const pollInterval = 3000; // 3秒一次，总共约10分钟

    const interval = setInterval(async () => {
      pollCount++;

      try {
        const res = await fetch(`/api/task/${tid}`);
        const data = await res.json();

        if (data.code === 200) {
          console.log(`轮询 #${pollCount}:`, data.data);
          const { state, imageUrl: url, failMsg, _debug } = data.data;
          console.log('state:', state, 'imageUrl:', url, 'debug:', _debug);

          // kie.ai API 返回的状态可能是 'success', 'ok', 'completed', 'SUCCEEDED', 'done' 等
          const successStates = ['success', 'ok', 'completed', 'SUCCEEDED', 'done', 'succeeded', 'finished'];
          const failStates = ['fail', 'failed', 'error', 'failed'];

          if (successStates.includes(state?.toLowerCase())) {
            clearInterval(interval);
            setImageUrl(url);
            setStatus('success');
            console.log('任务成功完成！');
          } else if (failStates.includes(state?.toLowerCase())) {
            clearInterval(interval);
            setStatus('error');
            setErrorMsg(failMsg || '生成图片失败');
            console.log('任务失败:', failMsg);
          } else {
            // 任务还在处理中，继续轮询
            console.log(`任务进行中 (${state})，继续轮询...`);
          }
        }
      } catch (err) {
        console.error('查询任务状态失败:', err);
      }

      // 超过最大轮询次数才停止
      if (pollCount >= maxPolls) {
        clearInterval(interval);
        setStatus('error');
        setErrorMsg('等待时间过长，请重试');
        console.log('轮询次数已达上限，停止轮询');
      }
    }, pollInterval);
  };

  // 下载图片
  const handleDownload = () => {
    if (!imageUrl) return;

    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `识字小报-${title}.png`;
    link.click();
  };

  // 重置
  const handleReset = () => {
    setPrompt('');
    setTaskId(null);
    setImageUrl(null);
    setStatus('');
    setErrorMsg('');
  };

  return (
    <div className="container">
      {!isAuthenticated ? (
        <div className="password-screen">
          <div className="password-box">
            <h2>🔒 儿童识字小报生成器</h2>
            <p>请输入访问密码</p>
            <form onSubmit={handlePasswordSubmit}>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="请输入密码"
              />
              <button type="submit" className="btn">确认</button>
            </form>
          </div>
        </div>
      ) : (
        <>
          <div className="header">
            <h1>📚 儿童识字小报生成器</h1>
            <button className="logout-btn" onClick={handleLogout}>退出</button>
          </div>

          <div className="card">
            {/* 场景选择 */}
            <div className="form-group">
              <label>选择场景</label>
              <div className="scene-cards">
                {scenes.map(scene => (
                  <div
                    key={scene.id}
                    className={`scene-card ${selectedScene === scene.id ? 'selected' : ''}`}
                    onClick={() => setSelectedScene(scene.id)}
                  >
                    <div className="icon">{SCENE_ICONS[scene.id]}</div>
                    <div className="name">{scene.name}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* 标题输入 */}
            <div className="form-group">
              <label htmlFor="title">小报标题</label>
              <input
                id="title"
                type="text"
                placeholder="例如：走进超市、快乐医院"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            {/* 词库预览 */}
            {words && (
              <div className="words-preview">
                <h4>📝 词库预览 ({scenes.find(s => s.id === selectedScene)?.name})</h4>
                {words.core && words.core.length > 0 && (
                  <div className="words-grid">
                    {words.core.map((w, i) => (
                      <span key={i} className="word-tag">
                        <span className="pinyin">{w.pinyin}</span>
                        <span className="word">{w.word}</span>
                      </span>
                    ))}
                  </div>
                )}
                {words.items && words.items.length > 0 && (
                  <div className="words-grid" style={{ marginTop: '10px' }}>
                    {words.items.map((w, i) => (
                      <span key={i} className="word-tag">
                        <span className="pinyin">{w.pinyin}</span>
                        <span className="word">{w.word}</span>
                      </span>
                    ))}
                  </div>
                )}
                {words.environment && words.environment.length > 0 && (
                  <div className="words-grid" style={{ marginTop: '10px' }}>
                    {words.environment.map((w, i) => (
                      <span key={i} className="word-tag">
                        <span className="pinyin">{w.pinyin}</span>
                        <span className="word">{w.word}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 错误提示 */}
            {errorMsg && <div className="error">{errorMsg}</div>}

            {/* 按钮 */}
            <div className="actions">
              <button className="btn" onClick={handleGeneratePrompt}>
                生成提示词
              </button>
              {prompt && (
                <div className="btn-group">
                  <button className="btn btn-secondary" onClick={() => setShowPrompt(!showPrompt)}>
                    {showPrompt ? '隐藏提示词' : '查看提示词'}
                  </button>
                  <button
                    className="btn"
                    onClick={handleGenerateImage}
                    disabled={status === 'generating'}
                  >
                    {status === 'generating' ? '生成中...' : '生成图片'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 提示词预览 */}
          {showPrompt && prompt && (
            <div className="card">
              <div className="prompt-preview">
                <h4>📄 生成的提示词</h4>
                <pre>{prompt}</pre>
              </div>
            </div>
          )}

          {/* 生成结果 */}
          {(status === 'generating' || status === 'success' || status === 'error') && (
            <div className="card result-section">
              <h3>🖼️ 生成结果</h3>

              <div className="image-container">
                {status === 'generating' && (
                  <div>
                    <div className="spinner"></div>
                    <p className="loading">正在生成图片，请稍候...</p>
                  </div>
                )}
                {status === 'success' && imageUrl && (
                  <img src={imageUrl} alt="识字小报" />
                )}
              </div>

              {status === 'success' && (
                <div className="buttons">
                  <button className="btn download-btn" onClick={handleDownload}>
                    ⬇️ 下载图片
                  </button>
                  <button className="btn btn-secondary" onClick={handleReset}>
                    🔄 重新生成
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}