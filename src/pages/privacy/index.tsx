import { View, Text, ScrollView } from '@tarojs/components'

export default function PrivacyPage() {
  return (
    <ScrollView scrollY className='h-full bg-white'>
      <View className='px-6 py-8'>
        <Text className='block text-xl font-bold text-gray-900 text-center mb-6'>
          数字性格密码解读小程序隐私协议
        </Text>
        <Text className='block text-xs text-gray-400 text-center mb-8'>
          更新日期：2025年1月1日 | 版本：1.0.0
        </Text>

        <View className='mb-6'>
          <Text className='block text-base font-bold text-gray-800 mb-2'>引言</Text>
          <Text className='block text-sm text-gray-600 leading-relaxed'>
            「数字性格密码解读「小程序（以下简称「本小程序「）由本小程序运营方开发和运营。我们深知个人信息对您的重要性，并会尽全力保护您的个人信息安全可靠。我们致力于维持您对我们的信任，恪守以下原则保护您的个人信息：权责一致原则、目的明确原则、选择同意原则、最小必要原则、确保安全原则、主体参与原则、公开透明原则等。{'\n\n'}
            本隐私协议适用于您通过微信小程序使用本小程序服务时涉及的个人信息处理活动。请您在使用本小程序前，仔细阅读并充分理解本隐私协议的全部内容。
          </Text>
        </View>

        <View className='mb-6'>
          <Text className='block text-base font-bold text-gray-800 mb-2'>一、信息收集范围</Text>
          <Text className='block text-sm text-gray-600 leading-relaxed'>
            为向您提供数字性格解读服务，我们可能会收集以下信息：{'\n\n'}
            1. 出生日期信息：包括出生年份、月份、日期，用于计算主性格数字、七魄数字、联合码等命理数据。{'\n\n'}
            2. 性别信息：用于十神关系和血亲关系的分析计算。{'\n\n'}
            3. 手机号后四位：用于手机号数字命理解读。{'\n\n'}
            4. 姓名信息：用于姓名拆字分析和命理解读。{'\n\n'}
            5. 微信OpenID：用于识别用户身份，保障账户安全（仅在您授权登录后获取）。{'\n\n'}
            6. 查询记录：您在小程序内的查询操作记录，仅保存在您的设备本地。{'\n\n'}
            我们不会收集与上述服务无关的个人信息，如通讯录、位置信息、相册权限等。
          </Text>
        </View>

        <View className='mb-6'>
          <Text className='block text-base font-bold text-gray-800 mb-2'>二、信息使用方式</Text>
          <Text className='block text-sm text-gray-600 leading-relaxed'>
            我们收集的信息仅用于以下目的：{'\n\n'}
            1. 提供数字性格解读服务：根据您输入的信息进行命理计算和解读。{'\n\n'}
            2. 提供教育方案建议：根据孩子的出生日期提供针对性的教育规划建议。{'\n\n'}
            3. 保存查询记录：将您的查询记录保存在设备本地，方便您随时回顾。{'\n\n'}
            4. 身份识别：通过微信OpenID识别您的身份，确保账户安全。{'\n\n'}
            我们不会将您的个人信息用于上述目的以外的任何用途，不会将您的信息用于广告投放、营销推广等商业目的。
          </Text>
        </View>

        <View className='mb-6'>
          <Text className='block text-base font-bold text-gray-800 mb-2'>三、信息存储说明</Text>
          <Text className='block text-sm text-gray-600 leading-relaxed'>
            1. 本地存储：您的查询记录（包括生日解读、手机号解读、姓名解读、教育方案等结果）仅保存在您的设备本地（微信Storage中），不会上传至我们的服务器。卸载小程序后，本地存储的记录将被清除。{'\n\n'}
            2. 云端存储：仅在您使用付费解读服务时，相关的付费记录会保存在云端，用于权益验证和消费记录查询。付费记录不包含您的详细解读内容，仅包含付费金额、时间和订单号等交易信息。{'\n\n'}
            3. 存储期限：本地存储的记录在您主动删除或卸载小程序前会一直保留。云端付费记录在您注销账户后将予以删除。{'\n\n'}
            4. 存储安全：我们采用行业标准的安全技术措施保护您的信息存储安全。
          </Text>
        </View>

        <View className='mb-6'>
          <Text className='block text-base font-bold text-gray-800 mb-2'>四、信息保护措施</Text>
          <Text className='block text-sm text-gray-600 leading-relaxed'>
            1. 我们采用加密传输、访问控制等安全技术措施保护您的个人信息。{'\n\n'}
            2. 我们对可能接触到您信息的员工采取严格权限管控，并与其签署保密协议。{'\n\n'}
            3. 我们定期进行安全评估和审计，确保信息保护措施的有效性。{'\n\n'}
            4. 尽管我们会尽最大努力保护您的信息安全，但请理解互联网环境并非百分之百安全，我们无法保证信息的绝对安全。
          </Text>
        </View>

        <View className='mb-6'>
          <Text className='block text-base font-bold text-gray-800 mb-2'>五、用户权利</Text>
          <Text className='block text-sm text-gray-600 leading-relaxed'>
            您对自己的个人信息享有以下权利：{'\n\n'}
            1. 查看权：您可以在小程序内随时查看您的查询记录。{'\n\n'}
            2. 修改权：如发现您的信息有误，您可以通过重新查询的方式更新记录。{'\n\n'}
            3. 删除权：您可以随时删除单条或全部查询记录。删除操作不可恢复。{'\n\n'}
            4. 撤回同意权：您可以通过清除小程序缓存或卸载小程序的方式撤回对本隐私协议的同意。{'\n\n'}
            5. 注销权：您可以联系我们申请注销账户，我们将在合理期限内删除您的相关信息。
          </Text>
        </View>

        <View className='mb-6'>
          <Text className='block text-base font-bold text-gray-800 mb-2'>六、第三方共享说明</Text>
          <Text className='block text-sm text-gray-600 leading-relaxed'>
            1. 我们不会与任何第三方共享您的个人信息，以下情况除外：{'\n\n'}
            a) 获得您的明确同意后；{'\n\n'}
            b) 根据法律法规的规定或行政、司法机关的要求；{'\n\n'}
            c) 为维护本小程序运营方的合法权益所必需的。{'\n\n'}
            2. 本小程序使用的微信平台可能会按照其自身的隐私政策收集和处理您的信息，请参阅微信平台的隐私政策了解详情。
          </Text>
        </View>

        <View className='mb-6'>
          <Text className='block text-base font-bold text-gray-800 mb-2'>七、隐私政策更新机制</Text>
          <Text className='block text-sm text-gray-600 leading-relaxed'>
            1. 我们可能会适时修改本隐私协议。当协议发生重大变更时，我们会在小程序内以弹窗、公告等方式通知您。{'\n\n'}
            2. 重大变更包括但不限于：服务模式的重大变化、个人信息收集范围或使用方式的重大变化、用户权利行使方式的重大变化等。{'\n\n'}
            3. 如您在隐私协议更新后继续使用本小程序，即表示您同意更新后的隐私协议。{'\n\n'}
            4. 本隐私协议的版本号可在协议顶部查看，每次更新都会升级版本号。
          </Text>
        </View>

        <View className='mb-6'>
          <Text className='block text-base font-bold text-gray-800 mb-2'>八、联系方式</Text>
          <Text className='block text-sm text-gray-600 leading-relaxed'>
            如果您对本隐私协议有任何疑问、意见或建议，可通过以下方式联系我们：{'\n\n'}
            1. 在小程序内通过「我的「页面提交反馈{'\n\n'}
            2. 通过微信小程序的客服功能联系我们{'\n\n'}
            我们将在收到您的反馈后尽快回复。
          </Text>
        </View>

        <View className='h-12' />
      </View>
    </ScrollView>
  )
}
