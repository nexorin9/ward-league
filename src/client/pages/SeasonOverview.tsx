import React, { useEffect, useState } from 'react';
import { Table, Tag, Space, Card, Typography, Button, message } from 'antd';
import { PushpinOutlined, EyeOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const { Title, Text } = Typography;

interface LeaderboardEntry {
  deptId: string;
  deptName: string;
  totalScore: number;
  rank: number;
  riskLevel: 'safe' | 'concern' | 'danger';
}

interface SeasonInfo {
  name: string;
  startDate: string;
  endDate: string;
  daysLeft: number;
}

interface LeaderboardResponse {
  code: number;
  data: {
    seasonId: string;
    period: {
      startDate: string;
      endDate: string;
      periodType: string;
    };
    scores: LeaderboardEntry[];
    generatedAt: string;
  };
}

interface SeasonInfoResponse {
  code: number;
  data: SeasonInfo;
}

const SeasonOverview: React.FC = () => {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [seasonInfo, setSeasonInfo] = useState<SeasonInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [pushing, setPushing] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [leaderboardRes, seasonRes] = await Promise.all([
        axios.get<LeaderboardResponse>('/api/season/leaderboard'),
        axios.get<SeasonInfoResponse>('/api/season/info'),
      ]);
      setLeaderboard(leaderboardRes.data.data.scores);
      setSeasonInfo(seasonRes.data.data);
    } catch (error) {
      message.error('获取数据失败');
    } finally {
      setLoading(false);
    }
  };

  const handlePushReport = async () => {
    setPushing(true);
    try {
      await axios.post('/api/push', { type: 'weekly' });
      message.success('推送成功！报告已发送至企业微信');
    } catch (error) {
      message.error('推送失败，请重试');
    } finally {
      setPushing(false);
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

  const columns = [
    {
      title: '排名',
      dataIndex: 'rank',
      key: 'rank',
      width: 80,
      render: (rank: number) => (
        <Text strong style={{ fontSize: 16 }}>
          {rank <= 3 ? `🥇${rank}` : rank}
        </Text>
      ),
    },
    {
      title: '科室名称',
      dataIndex: 'deptName',
      key: 'deptName',
    },
    {
      title: '积分',
      dataIndex: 'totalScore',
      key: 'totalScore',
      width: 100,
      sorter: (a: LeaderboardEntry, b: LeaderboardEntry) => a.totalScore - b.totalScore,
      defaultSortOrder: 'descend' as const,
    },
    {
      title: '保级风险',
      dataIndex: 'riskLevel',
      key: 'riskLevel',
      width: 100,
      render: (level: string) => (
        <Tag color={getRiskTagColor(level)}>{getRiskLabel(level)}</Tag>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      render: (_: unknown, record: LeaderboardEntry) => (
        <Space>
          <Button
            type="link"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/dept/${record.deptId}`)}
          >
            查看详情
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Card>
        <Space direction="vertical" style={{ width: '100%' }} size="large">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <Title level={4} style={{ margin: 0 }}>
                {seasonInfo?.name || '当前赛季'}
              </Title>
              <Text type="secondary">
                {seasonInfo
                  ? `赛季周期: ${seasonInfo.startDate} ~ ${seasonInfo.endDate}，剩余 ${seasonInfo.daysLeft} 天`
                  : '加载中...'}
              </Text>
            </div>
            <Button
              type="primary"
              icon={<PushpinOutlined />}
              onClick={handlePushReport}
              loading={pushing}
            >
              推送本周报告
            </Button>
          </div>

          <Table
            columns={columns}
            dataSource={leaderboard}
            rowKey="deptId"
            loading={loading}
            pagination={{ pageSize: 10 }}
          />
        </Space>
      </Card>
    </div>
  );
};

export default SeasonOverview;