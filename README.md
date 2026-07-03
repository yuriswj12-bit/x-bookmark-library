# X 书签库

一个本地优先的 X/Twitter 书签整理网页。公开仓库只包含应用代码和示例数据，不包含个人书签、缓存、截图或密钥。

## 功能

- 列表式浏览书签
- 搜索正文、标题、作者和主题
- 主题筛选
- 手动修改单条书签主题，保存到 `localStorage`
- 添加和删除本地书签
- 分批渲染，避免一次性加载大量卡片导致卡顿
- 直接打开原推文

## 本地运行

```bash
python -m http.server 8770
```

然后打开：

```text
http://127.0.0.1:8770/index.html
```

## 使用自己的数据

把个人导出的书签处理成 `window.BOOKMARKS_DATA = [...]` 格式并覆盖 `bookmarks-data.js`。

注意：不要把真实个人书签数据、缓存文件、API key 或账号隐私提交到公开仓库。

## 数据字段

每条书签建议包含：

- `id`
- `createdAt`
- `text`
- `displayTitle`
- `displayText`
- `screenName`
- `name`
- `url`
- `media`
- `theme`
- `metrics`
- `flags`

## 隐私说明

公开仓库里的 `bookmarks-data.js` 是示例数据。真实数据应只保存在本地。
