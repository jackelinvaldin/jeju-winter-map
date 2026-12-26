# 济州岛冬日环岛地图

2027 年 1 月 12 日至 16 日，三个人五天四晚的三维行程地图。路线、公交站到站时间、景点和酒店的到达时间、每一段的费用，都画在地图上。

**直接看地图：https://jackelinvaldin.github.io/jeju-winter-map/**

也可以下载 [index.html](index.html)，用浏览器打开，不联网也能看。

## 能做什么

- 按天看路线，每种交通方式用一种线
- 播放整段旅程，天色跟着日出日落变化
- 手机横屏全屏；双指缩放、旋转、倾斜
- 用“显示”开关酒店、站点、时间、花费等信息
- 在地图上加自己的标记，导出备份或 GPX
- 打印一页纸的整张时刻表

标记、备注和打卡只保存在各自的浏览器里，不会上传。

## 文件

| 位置 | 内容 |
|---|---|
| `index.html` | 构建好的成品，单个文件 |
| `src/data.js` | 行程、时刻、费用。改行程就改这里 |
| `src/scene.js` | 三维地形、车辆、光照、手势 |
| `src/ui.js`、`src/style.css` | 标注、面板、时间轴和样式 |
| `geo.json`、`sprites.json` | 地形、路线和图标数据 |
| `tests/` | 行程检查和浏览器测试 |
| `tools/` | 生成 `geo.json` 和 `sprites.json` 的脚本 |

## 改完重新生成

需要 Node.js 和 Python 3。

```
npm install
pip install -r requirements.txt
npm run check
npm run build
```

浏览器测试在 `tests` 目录里运行，例如 `python -X utf8 desktop.py`、`python -X utf8 gestures.py port`（`port` 竖屏，`land` 横屏，`rot` 锁定旋转时的横屏），需要装有 Chrome。

`tools/` 里的脚本留作参考，不能直接运行：它们用到的公交时刻网页存档属于第三方，没有放进仓库。处理好的结果已经在 `geo.json` 里。

## 数据来源

- 公交时刻和站点：[jejubus.fyi](https://jejubus.fyi/)、[济州公交信息](https://bus.jeju.go.kr/)
- 步行和打车路线：[OSRM](https://project-osrm.org/)，地图数据 © [OpenStreetMap](https://www.openstreetmap.org/copyright) 贡献者
- 地形：Mapzen Terrain Tiles；海岸线：GSHHG
- 三维：[three.js](https://threejs.org/)（MIT）；字体：Chiron GoRound（SIL OFL 1.1）

班次和价格查于 2026 年 12 月 26 日，出发前请再核对一次。
