import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Row, Col, Statistic, Button, Space, Typography, Tag, message } from 'antd';
import { ArrowLeftOutlined, PushpinOutlined } from '@ant-design/icons';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import axios from 'axios';

const { Title, Text } = Typography;

interface DeptDetailData {
  deptId: string;
  deptName: string;
  totalScore: number;
  rank: number;
  riskLevel: 'safe' | 'concern' | 'danger';
  occupancyRate: number;
  avgTurnoverTime: number;
  queueLength: number;
  fragmentationIndex: number;
  baseScore: number;
  turnoverScore: number;
  riskScore: number;
  occupancyTrend: { date: string; rate: number }[];
}

const DeptDetail: React.FC = () => {
  const { deptId } = useParams<{ deptId: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<DeptDetailData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (deptId) {
      fetchDeptData(deptId);
    }
  }, [deptId]);

  const fetchDeptData = async (id: string) => {
    try {
      const res = await axios.get(`/api/season/score/${id}`);
      setData(res.data as DeptDetailData);
    } catch (error) {
      message.error('获取科室详情失败');
    } finally {
      setLoading(false);
    }
  };

  const getRiskTagColor = (level: string) => {
    switch (level) {
      case 'safe':
        return 'green';
      case 'concern':
        return 'gold';
      case 'danger':
        return 'red';
      default:
        return 'default';
    }
  };

  const getRiskLabel = (level: string) => {
    switch (level) {
      case 'safe':
        return '安全';
      case 'concern':
        return '关注';
      case 'danger':
        return '危险';
      default:
        return '未知';
    }
  };

  const pieData = data
    ? [
        { name: '基础分', value: data.baseScore },
        { name: '周转效率分', value: data.turnoverScore },
        { name: '风险分', value: data.riskScore },
      ]
    : [];

  const COLORS = ['#1890ff', '#52c41a', '#ff4d4f'];

  if (loading) {
    return <Card loading />;
  }

  if (!data) {
    return <Card><Text>数据加载失败</Text></Card>;
  }

  return (
    <div>
      <Card>
        <Space direction="vertical" style={{ width: '100%' }} size="large">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Space>
              <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>
                返回
              </Button>
              <Title level={4} style={{ margin: 0 }}>
                {data.deptName}
              </Title>
              <Tag color={getRiskTagColor(data.riskLevel)}>
                {getRiskLabel(data.riskLevel)}
              </Tag>
            </Space>
            <Button type="primary" icon={<PushpinOutlined />} onClick={() => navigate(`/report/${deptId}`)}>
              查看报告单
            </Button>
          </div>

          <Row gutter={16}>
            <Col span={6}>
              <Card size="small">
                <Statistic title="当前积分" value={data.totalScore} suffix="分" />
              </Card>
            </Col>
            <Col span={6}>
              <Card size="small">
                <Statistic title="排名" value={data.rank} suffix="名" />
              </Card>
            </Col>
            <Col span={6}>
              <Card size="small">
                <Statistic
                  title="床位占用率"
                  value={data.occupancyRate * 100}
                  suffix="%"
                  precision={1}
                />
              </Card>
            </Col>
            <Col span={6}>
              <Card size="small">
                <Statistic title="平均周转时间" value={data.avgTurnoverTime} suffix="天" />
              </Card>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Card size="small" title="床位占用率趋势（近30天）">
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={data.occupancyTrend}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis domain={[0, 1]} tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} />
                    <Tooltip formatter={(v: number) => [`${(v * 100).toFixed(1)}%`, '占用率']} />
                    <Legend />
                    <Line type="monotone" dataKey="rate" stroke="#1890ff" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </Card>
            </Col>
            <Col span={12}>
              <Card size="small" title="积分构成">
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      dataKey="value"
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {pieData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </Card>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={8}>
              <Card size="small" title="周转效率指标">
                <Statistic title="平均排队长度" value={data.queueLength} suffix="人" />
                <Statistic title="空床碎片化指数" value={data.fragmentationIndex} suffix="" precision={3} />
              </Card>
            </Col>
            <Col span={16}>
              <Card size="small" title="保级风险说明">
                <Text>
                  {data.riskLevel === 'danger'
                    ? '⚠️ 当前处于保级危险区，需要重点关注床位周转效率，建议立即采取优化措施。'
                    : data.riskLevel === 'concern'
                    ? '⚡ 当前处于关注区，建议关注床位周转情况，防范保级风险。'
                    : '✅ 当前处于安全区，床位周转情况良好。'}
                </Text>
              </Card>
            </Col>
          </Row>
        </Space>
      </Card>
    </div>
  );
};

export default DeptDetail;