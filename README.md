# LTBdayGift

静态生日祝福网站，打开 `index.html`，完成原有登录后默认进入祝福卡片拼成五角星的开场，再自动衔接星河蛋糕。

- 默认五角星开场：`html/index1.html`
- 独立预览地址：`previews/star-intro.html`（与默认入口共用 `js/galaxy-intro-star.js` 和 `css/galaxy-intro-star.css`）
- 直接查看新版蛋糕：`html/BirthdayCake.html`
- 旧版倒计时：`html/index1-legacy.html`
- 旧版蛋糕：`html/BirthdayCake-legacy.html`

新版已隐藏“旧版回味”入口；旧版文件仍保留，可通过上面的独立路径访问。

新版交互：喜欢／不喜欢展示照片反馈；只有喜欢后才出现许愿和吹蜡烛按钮。吹灭后播放庆祝效果，再进入原有回忆页。照片加载失败不影响许愿。蛋糕保留拖动旋转、星河、小雪、流星雨和光环开关，加载或渲染异常时提供重试，避免自动换成不同样式的简化蛋糕。`?render=2d` 仍可显式打开原有测试降级模式。

新版画面与字体来自提供的 HTML，资源已提取到 `img/galaxy-cake/`、`css/galaxy-cake.css` 和 `js/galaxy-*.js`；Three.js 依赖保存在 `js/vendor/`，不依赖外部 CDN。网页通过 `js/galaxy-cake-texture.js` 加载与原 PNG 解码像素完全一致的无损 WebP 贴图，失败后重试原 PNG；每次请求最多等待 10 秒，全部失败显示重试入口。贴图解码后转成 CanvasTexture，正常 WebGL 2 设备保留原始 3072×800 分辨率，只有 WebGL 1 或显卡纹理上限要求时才转换尺寸。原画及无损 WebP 保留，蛋糕造型、绘画内容和配色不变。避免最前面的 6.8 MB 内嵌脚本阻塞开场；Three.js 与场景脚本延后执行，开场优先显示。原来的 `js/galaxy-cake-assets.js` 仍保留，仅在直接打开本地 HTML 时异步加载，以兼容文件来源的 WebGL 贴图。场景首次绘制前显示“蛋糕准备中…”。开场音乐与蛋糕音乐均提取自提供的 HTML：点击“轻触有惊喜”播放 `music/intro.m4a`，开场退出且蛋糕实际绘制完成后切换到 `music/cake.m4a`，登录期间保持静音。手动暂停后切换场景仍保持暂停；手机端不再提示或强制横屏。

本地预览：`python3 -m http.server 8765`，访问 `http://localhost:8765`。

视频在蛋糕首次绘制后提前下载，回忆页复用主页面中的完整缓存；首次请求失败或超时会自动重试一次，并提供当前页面的重新加载按钮。具体资源说明见 `videos/README.md`。

交互状态测试：`node --test tests/*.test.cjs`。
