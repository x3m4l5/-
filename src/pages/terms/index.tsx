import { View, Text, ScrollView } from '@tarojs/components'

export default function TermsPage() {
  return (
    <ScrollView scrollY className='h-full bg-white'>
      <View className='px-6 py-8'>
        <Text className='block text-xl font-bold text-gray-900 text-center mb-6'>
          数字性格密码解读小程序服务条款
        </Text>
        <Text className='block text-xs text-gray-400 text-center mb-8'>
          更新日期：2025年1月1日 | 版本：1.0.0
        </Text>

        <View className='mb-6'>
          <Text className='block text-base font-bold text-gray-800 mb-2'>一、服务协议的确认</Text>
          <Text className='block text-sm text-gray-600 leading-relaxed'>
            欢迎使用「数字性格密码解读「小程序（以下简称「本小程序「）。本服务条款（以下简称「本条款「）是您与本小程序运营方之间关于使用本小程序服务所订立的协议。请您仔细阅读本条款的全部内容，如果您对本条款有任何疑问，可通过小程序内提供的联系方式向我们咨询。{'\n\n'}
            您通过微信授权登录并使用本小程序，即表示您已充分阅读、理解并接受本条款的全部内容，并与本小程序运营方达成一致，成为本小程序的「用户「。如果您不同意本条款的任何内容，请立即停止使用本小程序。
          </Text>
        </View>

        <View className='mb-6'>
          <Text className='block text-base font-bold text-gray-800 mb-2'>二、服务内容</Text>
          <Text className='block text-sm text-gray-600 leading-relaxed'>
            本小程序为您提供基于数字命理学的性格解读服务，具体包括：{'\n\n'}
            1. 生日解读：根据您输入的出生日期，计算主性格数字、七魄数字、联合码等，并提供相应的性格分析解读。{'\n\n'}
            2. 手机号后四位解读：根据您输入的手机号后四位数字，进行数字命理分析。{'\n\n'}
            3. 姓名解读：根据您输入的姓名汉字，通过部首笔画分析进行姓名命理解读。{'\n\n'}
            4. 孩子教育方案：根据孩子的出生日期，提供针对性的教育规划建议。{'\n\n'}
            5. 历史记录管理：您的查询记录保存在设备本地，方便您随时回顾。{'\n\n'}
            您理解并同意，本小程序提供的解读内容仅供参考和娱乐，不构成任何专业建议（包括但不限于医疗、法律、金融、心理咨询等领域的建议）。
          </Text>
        </View>

        <View className='mb-6'>
          <Text className='block text-base font-bold text-gray-800 mb-2'>三、服务变更、中断或终止</Text>
          <Text className='block text-sm text-gray-600 leading-relaxed'>
            1. 本小程序运营方有权随时修改、升级或暂停本小程序的部分或全部功能，无需事先通知。{'\n\n'}
            2. 因不可抗力、系统维护或升级等原因导致服务中断或终止的，本小程序运营方不承担责任，但会尽快恢复服务。{'\n\n'}
            3. 本小程序运营方有权在必要时终止向某一用户提供服务，无需事先通知。
          </Text>
        </View>

        <View className='mb-6'>
          <Text className='block text-base font-bold text-gray-800 mb-2'>四、使用规则</Text>
          <Text className='block text-sm text-gray-600 leading-relaxed'>
            1. 您在使用本小程序时，必须遵守中华人民共和国相关法律法规，不得利用本小程序从事任何违法或不当活动。{'\n\n'}
            2. 您不得对本小程序进行反向工程、反向编译、反汇编或以其他方式试图发现本小程序的源代码。{'\n\n'}
            3. 您不得利用本小程序传播病毒、木马等恶意程序，或进行任何危害网络安全的行为。{'\n\n'}
            4. 您应妥善保管您的账户信息，因您自身原因导致的账户安全问题由您自行承担。
          </Text>
        </View>

        <View className='mb-6'>
          <Text className='block text-base font-bold text-gray-800 mb-2'>五、知识产权</Text>
          <Text className='block text-sm text-gray-600 leading-relaxed'>
            1. 本小程序的所有内容，包括但不限于文字、图片、界面设计、版面框架、数据资料等，均受中华人民共和国著作权法、商标法、专利法及其他知识产权相关法律的保护。{'\n\n'}
            2. 未经本小程序运营方书面许可，任何单位或个人不得以任何方式、任何理由对本小程序内容进行复制、转载、修改、传播或用于其他商业用途。{'\n\n'}
            3. 本小程序中使用的数字命理学理论和计算方法，基于传统文化知识整理，仅供学习交流使用。
          </Text>
        </View>

        <View className='mb-6'>
          <Text className='block text-base font-bold text-gray-800 mb-2'>六、隐私保护</Text>
          <Text className='block text-sm text-gray-600 leading-relaxed'>
            1. 本小程序重视用户隐私保护，具体隐私政策请参见《隐私协议》。{'\n\n'}
            2. 您的查询记录仅保存在您的设备本地，不会上传至服务器（付费记录除外，用于权益验证）。{'\n\n'}
            3. 本小程序不会向任何第三方提供您的个人信息，法律法规另有规定的除外。
          </Text>
        </View>

        <View className='mb-6'>
          <Text className='block text-base font-bold text-gray-800 mb-2'>七、免责声明</Text>
          <Text className='block text-sm text-gray-600 leading-relaxed'>
            1. 本小程序提供的数字性格解读内容基于传统数字命理学理论，仅供娱乐和参考，不具有科学依据，不构成任何形式的专业建议。{'\n\n'}
            2. 您因使用本小程序解读结果所做出的任何决策，由您自行承担责任，本小程序运营方不承担任何责任。{'\n\n'}
            3. 本小程序不保证服务不会中断，对因系统故障、网络问题或其他不可抗力导致的服务中断不承担责任。{'\n\n'}
            4. 本小程序不对因您使用本小程序而导致的任何直接、间接、附带、特殊或惩罚性的损害承担责任。
          </Text>
        </View>

        <View className='mb-6'>
          <Text className='block text-base font-bold text-gray-800 mb-2'>八、其他条款</Text>
          <Text className='block text-sm text-gray-600 leading-relaxed'>
            1. 本条款的订立、执行和解释均适用中华人民共和国法律。{'\n\n'}
            2. 如本条款中的任何条款无论因何种原因完全或部分无效或不具有执行力，本条款的其余条款仍应有效并且有约束力。{'\n\n'}
            3. 本小程序运营方有权根据法律法规变化或业务需要修改本条款，修改后的条款将在小程序内公布。如您继续使用本小程序，即视为同意修改后的条款。{'\n\n'}
            4. 本条款自您同意之日起生效。
          </Text>
        </View>

        <View className='h-12' />
      </View>
    </ScrollView>
  )
}
