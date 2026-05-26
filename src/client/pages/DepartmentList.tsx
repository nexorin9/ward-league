import React, { useEffect, useState } from 'react';
import { Card, Input, List, Tag, Button, Typography, Space, message } from 'antd';
import { EyeOutlined, SearchOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const { Title, Text } = Typography;

interface Department {
  deptId: string;
  deptName: string;
  totalBeds: number;
  occupiedBeds: number;
  occupancyRate: number;
  riskLevel: 'safe' | 'concern' | 'danger';
}

const DepartmentList: React.FC = () => {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [filteredDepts, setFilteredDepts] = useState<Department[]>([]);
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchDepartments();
  }, []);

  useEffect(() => {
    if (searchText) {
      setFilteredDepts(
        departments.filter((d) => d.deptName.toLowerCase().includes(searchText.toLowerCase()))
      );
    } else {
      setFilteredDepts(departments);
    }
  }, [searchText, departments]);

  const fetchDepartments = async () => {
    try {
      const res = await axios.get('/api/departments');
      setDepartments(res.data as Department[]);
      setFilteredDepts(res.data as Department[]);
    } catch (error) {
      message.error('获取科室列表失败');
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

  return (
    <div>
      <Card>
        <Space direction="vertical" style={{ width: '100%' }} size="large">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Title level={4} style={{ margin: 0 }}>
              全院科室列表
            </Title>
            <Input
              placeholder="搜索科室名称"
              prefix={<SearchOutlined />}
              style={{ width: 200 }}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
          </div>

          <List
            loading={loading}
            dataSource={filteredDepts}
            renderItem={(item) => (
              <List.Item
                actions={[
                  <Button
                    type="link"
                    icon={<EyeOutlined />}
                    onClick={() => navigate(`/dept/${item.deptId}`)}
                  >
                    查看详情
                  </Button>,
                ]}
              >
                <List.Item.Meta
                  title={
                    <Space>
                      <Text strong>{item.deptName}</Text>
                      <Tag color={getRiskTagColor(item.riskLevel)}>
                        {getRiskLabel(item.riskLevel)}
                      </Tag>
                    </Space>
                  }
                  description={
                    <Text type="secondary">
                      床位数: {item.totalBeds} | 占用: {item.occupiedBeds} | 占用率: {(item.occupancyRate * 100).toFixed(1)}%
                    </Text>
                  }
                />
              </List.Item>
            )}
          />
        </Space>
      </Card>
    </div>
  );
};

export default DepartmentList;