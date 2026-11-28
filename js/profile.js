// プレイヤーのプロフィール（名前・立ち絵）。保存は storage.js の profile
//   名前：10文字まで。空欄のときは「ボク」。台本の「{名前}」と、話者「ボク」の名前欄は、この名前になる
//   立ち絵：1〜4（images/story/C700_1.png 〜 C700_4.png。なければ、仮の影の絵）
export const NAME_MAX = 10;
export const DEFAULT_NAME = 'ボク';
export const PORTRAITS = 4;
export const NAME_TAG = '{名前}';
export const portraitUrl = n => `images/story/C700_${n}.png`;

// 名前を整える（前後の空白・改行などを消して、10文字までに）
export const normName = s => [...String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim()].slice(0, NAME_MAX).join('');
export const normPortrait = n => { const v = Math.trunc(Number(n)); return Number.isFinite(v) && v >= 1 && v <= PORTRAITS ? v : 1; };
export const normProfile = o => ({ name: normName(o && o.name), portrait: normPortrait(o && o.portrait) });

// いまの名前（空欄なら「ボク」）。st＝保存データ（store.get()）
export const playerName = st => normName(st && st.profile && st.profile.name) || DEFAULT_NAME;
// 文の中の「{名前}」を、プレイヤーの名前に
export const withName = (text, st) => String(text ?? '').split(NAME_TAG).join(playerName(st));
