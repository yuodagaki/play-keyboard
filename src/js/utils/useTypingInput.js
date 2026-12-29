import { useEffect, useRef } from 'https://esm.sh/react';
import { flushSync } from 'https://esm.sh/react-dom';
import { typingKey } from './inputMode.js';

// 単語の あと、打ち終わった 形を 見せておく 時間
export const WORD_SWITCH_MS = 120;

// 打鍵の 受けつけ（バトル・エンドレス・5もんで 共通）。
// リスナーは 1回だけ つけて、いつも さいごに 描いた 画面の onKey を よぶ。
export function useTypingInput(onKey) {
  const handler = useRef(onKey);
  handler.current = onKey;
  const pending = useRef(null); // まだ 出していない つぎの もんだい
  const skipN = useRef(false);

  useEffect(() => {
    const listener = (e) => {
      const key = typingKey(e);
      if (!key) return;
      // 語のおわりの「ん」を n 1回で おえたあとの、2つめの n は すてる
      const extra = skipN.current && key === 'n';
      skipN.current = false;
      if (extra) return;
      // 待っている 間に 打たれたら、すぐ つぎへ すすんで その 打鍵を 使う
      if (pending.current) flushSync(pending.current.run);
      handler.current(key);
    };
    window.addEventListener('keydown', listener);
    return () => {
      window.removeEventListener('keydown', listener);
      clearTimeout(pending.current?.timer);
    };
  }, []);

  return {
    // fn（つぎの もんだいを 出す）を ms 後に 実行。それまでに 打鍵が あれば 先に 実行する
    later(fn, ms = WORD_SWITCH_MS) {
      const run = () => {
        clearTimeout(pending.current?.timer);
        pending.current = null;
        fn();
      };
      pending.current = { run, timer: setTimeout(run, ms) };
    },
    skipExtraN(skip) { skipN.current = skip; },
  };
}
