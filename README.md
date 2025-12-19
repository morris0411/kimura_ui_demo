## 材料取り最適化ビューア（Next.js UI）

このリポジトリは、鋳物用ブロック材の**材料取り最適化結果を可視化する Web アプリケーション**です。  
Python 側のソルバーが出力した `lns_result.json` を読み込み、部品の分解結果とストック材への配置を 3D とテーブルで確認できます。

現状は **モック UI フェーズ** であり、

- 入力データの選択
- 最適化ジョブ実行の疑似画面
- 結果の 3D ビューアと一覧テーブル

を Next.js 上で先行実装しています（バックエンドの最適化処理はこの UI には含まれていません）。

---

## 使用技術

- **Next.js 16（App Router）**: `app/` ディレクトリベースのルーティング構成
- **React 19 / TypeScript**: 型付きの UI 実装
- **Tailwind CSS / shadcn/ui / Radix UI**: Card / Table / Button などの UI コンポーネントとスタイル
- **react-three-fiber / @react-three/drei / three**: 3D 表示（部品分解・ストック材配置）のレンダリング
- **lucide-react**: アイコン表示

---

## 画面構成と主な機能

### ダッシュボード（`/`）

- 歩留まり・使用ストック数・総切断ステップ数などの KPI をカードで表示（現状はダミー値）
- 「入力データの選択」「前回結果を表示」へのクイックリンク
- 簡易な実行履歴（テストサンプル 1 件）の表示

### 入力データ選択（`/input`）

- `*_ntrl.txt` の部品ファイルを **複数選択**（ドラッグ＆ドロップ または ファイル選択ダイアログ）
- 各部品について以下をテーブル表示
  - フォルダ名（部品群 ID）
  - 部品 ID
  - 長さ / 幅 / 高さ（mm）
  - 体積（mm³）
  - ファイルパス
- 部品が 1 件以上読み込まれると「最適化を実行」ボタンが有効になり、`/results` へ遷移（現状モック）

### 最適化の実行（モック）（`/run`）

- ジョブ名・対象データ・主要パラメータ（探索時間上限 / ビーム幅 / 破壊率など）を表示
- 「最適化を実行（モック）」ボタンで進捗バーとログを疑似的に更新
- 実行完了後に
  - 「結果を見る」（`/results` へ）
  - 「ダッシュボードに戻る」（`/` へ）
  のボタンを表示

### 結果ビューア（`/results`）

- `public/data/lns_result.json` を読み込み、次の KPI をカード表示
  - 歩留まり
  - 使用ストック数
  - 総切断ステップ数
  - 総ピース数
- 「部品選択」カードで、可視化対象の部品をチェックボックスで複数選択
- 2 つの 3D ビューアを横並びで表示
  - **部品分解 3D**: 部品がどのようなピースに分割されているかを表示
  - **ストック材配置 3D**: 各ピースがどのストック材のどの位置に入っているかを表示
- 下部の「構成ピース一覧」テーブルと 3D ビューアが連動
  - 行にマウスオーバーすると対応する 3D ピースをハイライト
  - 行クリック・3D ピースクリックで選択状態になり、両方のビューで強調表示
  - ページ余白をクリックすると選択状態をリセット
- 「切断手順（カットツリー）」カードで、ストック材の切断手順を可視化
  - **左**: 2D の二分木（ノードクリックで選択）
  - **中央**: 選択ノードの詳細（寸法 / 位置 / 状態。完成の場合は `piece_ids` を表示）＋凡例
  - **右**: 3D（ストック外形、切断対象の枠線強調、切断面の枠線＋ハッチ、XYZ 軸/定規/ギズモ）
  - **ステップ表**: 現在ステップ行を赤ハイライト。ツリーで選択したときに該当行へ自動スクロール

---

## データ仕様（抜粋）

UI は `public/data/lns_result.json` を読み込みます。切断手順ビューは主に以下を使用します。

- `cut_plan.stocks[].cut_operations[]`
  - `axis`, `coord`
  - `target: { id, xyz, dims, piece_ids? }`
  - `children: [{ id, xyz, dims, piece_ids? }, { ... }]`

※ `piece_ids` は完成ピース判定や詳細表示に利用します。

---

## セットアップ手順

- **前提環境**
  - Node.js 18 以上（推奨）
  - npm / pnpm / yarn などのパッケージマネージャ

- **インストール**
  1. リポジトリをクローン
  2. `kimura_ui` ディレクトリへ移動
  3. 依存関係をインストール

  ```bash
  cd kimura_ui
  npm install
  ```

- **開発サーバー起動**

  ```bash
  npm run dev
  ```

  ブラウザで `http://localhost:3000` にアクセスすると UI が表示されます。

- **Lint チェック（任意）**

  ```bash
  npm run lint
  ```

---

## 開発中によく使うコマンド

```bash
npm run dev    # 開発サーバー起動
npm run build  # 本番ビルド
npm run start  # 本番ビルドの起動
npm run lint   # Lint チェック
```

---

## ディレクトリ構成（抜粋）

```text
kimura_ui/
  app/
    page.tsx           ... ダッシュボード
    input/page.tsx     ... 入力データ選択画面
    run/page.tsx       ... 最適化実行（モック）画面
    results/page.tsx   ... 3D ビューア＋構成ピース一覧
    globals.css        ... グローバルスタイル
    layout.tsx         ... 共通レイアウト（AppShell をラップ）

  components/
    app-shell.tsx             ... 上部バー＋ナビゲーションを含むアプリ共通レイアウト
    stock-viewer-3d.tsx       ... ストック材配置の 3D ビューア
    part-breakdown-viewer.tsx ... 部品分解 3D ビューア
    piece-info-table.tsx      ... 構成ピース一覧テーブル
    cut-tree-viewer.tsx       ... 切断手順（カットツリー）ビュー（2D/詳細/操作/ステップ表）
    cut-tree-viewer-3d.tsx    ... 切断手順（カットツリー）3D 表示（切断面/軸/定規/ギズモ）
    scaled-stage.tsx          ... 画面スケール調整（Canvas のサイズ追従前提）
    ui/                       ... Button / Card / Table などの共通 UI コンポーネント

  lib/
    types.ts        ... 最適化結果データやピース情報などの TypeScript 型定義
    color-utils.ts  ... 部品・ピースごとの色分けロジック
    cut-tree.ts     ... カットツリー構築・レイアウト・ステップ解析ロジック
    utils.ts        ... 共通ユーティリティ

  public/
    data/lns_result.json  ... Python 側ソルバー出力を想定したサンプル結果 JSON
```

---

## 参考リンク

- Next.js ドキュメント: https://nextjs.org/docs
- Next.js チュートリアル: https://nextjs.org/learn
- Next.js GitHub リポジトリ: https://github.com/vercel/next.js
