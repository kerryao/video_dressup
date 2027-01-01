/**
 * ============================================================================
 *  换装小游戏 · 配置文件
 * ----------------------------------------------------------------------------
 *  以后加衣服、加分类、调层级，**只改这个文件**，不用动 js 里的代码。
 *  改完保存 → 刷新网页即可。
 * ============================================================================
 *
 *  ┌──────────────────────────────────────────────────────────────────────┐
 *  │ 两个东西决定一切：                                                    │
 *  │   1) window.GROUPS  → 面板上分几类（手机端就是底部那排标签）           │
 *  │   2) window.LAYERS  → 每个图层的图片 / 名字 / 属于哪类                 │
 *  │                                                                      │
 *  │ 层级（谁盖谁）只由 **LAYERS 数组的顺序** 决定：                        │
 *  │   数组越靠前 = 越在下面；越靠后 = 越在上面。                          │
 *  │ GROUPS 的顺序只影响面板标签的排列，不影响层级。                        │
 *  └──────────────────────────────────────────────────────────────────────┘
 *
 *  【加一个新分类】（比如「袜子」）
 *    1. 在 GROUPS 里加一行：{ id: 'socks', label: '袜子', single: true }
 *    2. 在 LAYERS 里，把 socks 的图按想要的层级插进去
 *    3. 刷新 —— 面板（手机端底部栏）就多出一个「袜子」标签
 *    4. 想让它默认没穿：on: false
 *
 *  【一条图层的字段】
 *    id     唯一名字，英文数字，不能重复
 *    name   面板上显示的名字（随便改，只影响显示）
 *    group  属于 GROUPS 里哪个 id
 *    src    图片路径，**必须是 1080×1080 的透明 PNG**
 *    thumb  面板小图，省略就自动用 src
 *    single true=同组只能穿一件 / false=可叠加；不写就跟随所属分组的设置
 *    on     默认是否穿上，不写就是 true
 *
 *  加新图后想让面板小图好看点，跑一次：python tools/make_thumbs.py
 * ============================================================================
 */

/** 视频页播放的文件（1080×1080 的 mp4，放在 assets/ 里） */
window.VIDEO_SRC = 'assets/video.mp4';

/* ==========================================================================
   分组（面板分类 / 手机端底部标签）
   --------------------------------------------------------------------------
   顺序 = 面板里从左到右的顺序，**不决定图层上下层**
     single    true = 同组只能穿一件（点另一件会替换），false = 可多件叠加
     required  true = 必穿，不能脱（只有本体是 true）
   ========================================================================== */
window.GROUPS = [
  { id: 'body', label: '本体', single: true, required: true },
  { id: 'outfit', label: '衣服', single: true },
  { id: 'eyeglasses', label: '眼镜', single: true },
  { id: 'other', label: '其他', single: false },
  { id: 'hat', label: '帽子', single: true },
];

/* ==========================================================================
   图层
   --------------------------------------------------------------------------
   ★ 数组顺序 = 层级。下面按「 衣服 → 其他 → 帽子」排好了，
     以后加新图，插在对应那一段里就行。
   ========================================================================== */
window.LAYERS = [
  /* ------------------------------- 本体 ------------------------------- */
  {
    id: 'body',
    name: '本体',
    group: 'body',
    src: 'assets/body.png',
    thumb: 'assets/thumbs/body.png',
    on: true,
  },

  /* ------------------------------- 衣服 ------------------------------- */
  {
    id: 'outfit-1',
    name: '衣服 1',
    group: 'outfit',
    src: 'assets/outfit/1.png',
    thumb: 'assets/thumbs/outfit-1.png',
    on: true,
  },
  {
    id: 'outfit-2',
    name: '衣服 2',
    group: 'outfit',
    src: 'assets/outfit/2.png',
    thumb: 'assets/thumbs/outfit-2.png',
    on: false,
  },
  {
    id: 'outfit-3',
    name: '衣服 3',
    group: 'outfit',
    src: 'assets/outfit/3.png',
    thumb: 'assets/thumbs/outfit-3.png',
    on: false,
  },
  {
    id: 'outfit-4',
    name: '衣服 4',
    group: 'outfit',
    src: 'assets/outfit/4.png',
    thumb: 'assets/thumbs/outfit-4.png',
    on: false,
  },
  {
    id: 'outfit-5',
    name: '衣服 5',
    group: 'outfit',
    src: 'assets/outfit/5.png',
    thumb: 'assets/thumbs/outfit-5.png',
    on: false,
  },
  {
    id: 'outfit-6',
    name: '衣服 6',
    group: 'outfit',
    src: 'assets/outfit/6.png',
    thumb: 'assets/thumbs/outfit-6.png',
    on: false,
  },
  {
    id: 'outfit-7',
    name: '衣服 7',
    group: 'outfit',
    src: 'assets/outfit/7.png',
    thumb: 'assets/thumbs/outfit-7.png',
    on: false,
  },

  /* ------------------------------- 眼镜 ------------------------------- */
  {
    id: 'eyeglasses-1',
    name: '眼镜 1',
    group: 'eyeglasses',
    src: 'assets/eyeglasses/1.png',
    thumb: 'assets/thumbs/eyeglasses-1.png',
    on: false,
  },
  {
    id: 'eyeglasses-2',
    name: '眼镜 2',
    group: 'eyeglasses',
    src: 'assets/eyeglasses/2.png',
    thumb: 'assets/thumbs/eyeglasses-2.png',
    on: false,
  },
 /* ------------------------------- 其他 ------------------------------- */
  {
    id: 'extra-1',
    name: '配饰 1',
    group: 'other',
    src: 'assets/extra/1.png',
    thumb: 'assets/thumbs/extra-1.png',
    on: false,
  },
  {
    id: 'extra-2',
    name: '配饰 2',
    group: 'other',
    src: 'assets/extra/2.png',
    thumb: 'assets/thumbs/extra-2.png',
    on: false,
  },
  {
    id: 'extra-3',
    name: '配饰 3',
    group: 'other',
    src: 'assets/extra/3.png',
    thumb: 'assets/thumbs/extra-3.png',
    on: false,
  },
  {
    id: 'extra-4',
    name: '配饰 4',
    group: 'other',
    src: 'assets/extra/4.png',
    thumb: 'assets/thumbs/extra-4.png',
    on: false,
  },
  {
    id: 'extra-5',
    name: '配饰 5',
    group: 'other',
    src: 'assets/extra/5.png',
    thumb: 'assets/thumbs/extra-5.png',
    on: false,
  },
  {
    id: 'extra-6',
    name: '配饰 6',
    group: 'other',
    src: 'assets/extra/6.png',
    thumb: 'assets/thumbs/extra-6.png',
    on: false,
  },
  {
    id: 'extra-7',
    name: '配饰 7',
    group: 'other',
    src: 'assets/extra/7.png',
    thumb: 'assets/thumbs/extra-7.png',
    on: false,
  },
  {
    id: 'extra-8',
    name: '配饰 8',
    group: 'other',
    src: 'assets/extra/8.png',
    thumb: 'assets/thumbs/extra-8.png',
    on: false,
  },

    /* ------------------ 帽子（最上层，盖在所有东西上面） ------------------ */
  {
    id: 'hat-1',
    name: '帽子 1',
    group: 'hat',
    src: 'assets/hat/1.png',
    thumb: 'assets/thumbs/hat-1.png',
    on: false,
  },
  {
    id: 'hat-2',
    name: '帽子 2',
    group: 'hat',
    src: 'assets/hat/2.png',
    thumb: 'assets/thumbs/hat-2.png',
    on: false,
  },
  {
    id: 'hat-3',
    name: '帽子 3',
    group: 'hat',
    src: 'assets/hat/3.png',
    thumb: 'assets/thumbs/hat-3.png',
    on: false,
  },
];
