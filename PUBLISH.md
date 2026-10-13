# 发布到 GitHub Pages（3 步）

本地仓库已准备好：`D:\大二作业\工设专业课\课题四\rolo-feed`

## 1. 浏览器新建仓库
打开：https://github.com/new

- Repository name: **rolo-feed**
- Public
- **不要**勾选 Add README（本地已有）
- Create repository

## 2. 在本文件夹终端执行（把 USER 换成你的 GitHub 用户名）

```bash
cd "D:\大二作业\工设专业课\课题四\rolo-feed"
git remote add origin https://github.com/USER/rolo-feed.git
git push -u origin main
```

若提示登录：用浏览器登录 GitHub，或 Personal Access Token 当密码。

## 3. 打开 Pages
仓库页面 → **Settings** → **Pages**

- Source: **Deploy from a branch**
- Branch: **main** / **Root**
- Save

等 1–3 分钟，作品集链接就是：

```
https://USER.github.io/rolo-feed/
```

把这个 URL 贴进作品集即可。