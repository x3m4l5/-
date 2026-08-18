项目AI 你好，请改两个文件，让正式版（production 构建）也能通过密码解锁测试会员和内部视图。

## 当前问题

当前 `pages/internal/index.tsx` 是**前端本地直接比对** `DEV_TEST_MEMBER_PWD` 和 `DEV_INTERNAL_PWD`：
- 273456 → 设 `isTestMember='1'`（测试会员态）
- wenying2026 → 设 `isInternal=true`（内部视图）

但 production 构建时这两个 defineConstants 是空串，导致**正式版输入任何密码都无法解锁**。

## 改动方案

### 1. 后端 `internal.controller.ts`（或对应接口文件）

修改 `/api/internal/verify` 接口，使其同时查询 `config` 表里的 `internal_pwd` 和 `test_member_pwd`：

```ts
// POST /api/internal/verify
async verifyInternal(body: { password: string }) {
  const internalPwd = await this.configService.get('internal_pwd');
  const testMemberPwd = await this.configService.get('test_member_pwd');

  if (body.password === testMemberPwd) {
    return { success: true, type: 'test_member' };
  }
  if (body.password === internalPwd) {
    return { success: true, type: 'internal' };
  }
  return { success: false, type: null };
}
```

数据库已由用户添加 `test_member_pwd=273456`，`internal_pwd=wenying2026` 保持不动。

### 2. 前端 `src/pages/internal/index.tsx`

改成：**先本地比对（dev 版用 defineConstants），本地为空时再调后端接口**。

伪代码：

```ts
const verifyPassword = async (pwd: string) => {
  // dev 模式：优先走本地 defineConstants
  if (DEV_TEST_MEMBER_PWD && pwd === DEV_TEST_MEMBER_PWD) {
    setStorage('isTestMember', '1');
    return;
  }
  if (DEV_INTERNAL_PWD && pwd === DEV_INTERNAL_PWD) {
    setStorage('isInternal', true);
    return;
  }
  // production 模式：调后端验证
  const res = await cloudApiVerifyInternal(pwd);
  if (res.success && res.type === 'test_member') {
    setStorage('isTestMember', '1');
  } else if (res.success && res.type === 'internal') {
    setStorage('isInternal', true);
  } else {
    showToast('密码错误');
  }
};
```

这样：
- dev 版真机调试：仍然本地快速解锁（测试会员 273456 / 内部 wenying2026）
- production 正式版：无本地密码时走后端验证，两个密码都能解锁对应功能

## 注意

- 不需要改 `config/dev.ts` 或 `config/prod.ts`，defineConstants 保持现状
- 不需要改 `global.d.ts`
- 测试会员态和内部态的 storage key 名称保持不变：`isTestMember` 和 `isInternal`
