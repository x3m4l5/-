import './polyfills';
import { PropsWithChildren, useEffect } from 'react';
import Taro from '@tarojs/taro';
import { LucideTaroProvider } from 'lucide-react-taro';
import '@/app.css';
import { Toaster } from '@/components/ui/toast';
import { Preset } from './presets';
import { initCloud, login } from '@/utils/cloud';
import { Network } from '@/network';

const App = ({ children }: PropsWithChildren) => {
  useEffect(() => {
    // 初始化云开发并自动登录
    const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP;
    if (isWeapp) {
      const ok = initCloud();
      if (ok) {
        login().catch(() => {});
        Network.preloadContainerCloud(); // 提前预热跨环境云调用，避免首次支付 callContainer 102002 超时
      }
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
