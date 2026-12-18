const n=`const low = { value: 'low', label: '低' }
const high = { value: 'high', label: '高' }

export const models = [
  {
    id: 'a',
    label: '模型 A',
    features: [
      {
        key: 'reasoning',
        label: '思考强度',
        type: 'select' as const,
        defaultValue: 'off',
        options: [{ value: 'off', label: '关闭' }, low, high, { value: 'extra-high', label: '超高' }],
      },
      { key: 'search', label: '联网搜索', type: 'switch' as const },
    ],
  },
  {
    id: 'b',
    label: '模型 B',
    features: [
      {
        key: 'reasoning',
        label: '思考强度',
        type: 'select' as const,
        defaultValue: 'low',
        options: [low, high],
      },
    ],
  },
  {
    id: 'c',
    label: '模型 C',
    features: [
      {
        key: 'reasoning',
        label: '思考强度',
        type: 'select' as const,
        options: [{ value: 'blocked', label: '暂不可用', disabled: true }, low, high],
      },
      { key: 'format', label: '输出格式', type: 'select' as const, options: [] },
    ],
  },
]

export const initialFeatureValues = { reasoning: 'extra-high', search: true }
`;export{n as default};
