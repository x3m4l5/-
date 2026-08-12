import './polyfills';
import { PropsWithChildren, useEffect } from 'react';
import Taro from '@tarojs/taro';
import { LucideTaroProvider } from 'lucide-react-taro';
import '@/app.css';
import { Toaster } from '@/components/ui/toast';
import { Preset } from './presets';
import { initCloud, login } from '@/utils/cloud';
import { Network } from '@/network';
import { ensureJwt } from '@/utils/h5-auth';

const App = ({ children }: PropsWithChildren) => {
  useEffect(() => {
    const env = Taro.getEnv();
    if (env === Taro.ENV_TYPE.WEAPP) {
      // 小程序端：初始化云开发并自动登录
      const ok = initCloud();
      if (ok) {
        login().catch(() => {});
        Network.preloadContainerCloud();
      }
    } else if (env === Taro.ENV_TYPE.WEB) {
      // H5 外部站：获取设备匿名 JWT（供后端 @Identity() 识别身份）
      ensureJwt().catch(() => {});
    }
  }, []);

  return (
    <LucideTaroProvider defaultColor="#000" defaultSize={24}>
      <Preset>{children}</Preset>
      <Toaster />
    </LucideTaroProvider>
  );
};

export default App;
