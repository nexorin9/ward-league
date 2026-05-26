import React, { useEffect, useState } from 'react';
import { Table, Button, Space, Tag, message } from 'antd';
import { EyeOutlined, PrinterOutlined, SendOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

interface ReportRecord {
  id: string;
  deptId: string;
  deptName: string;
  seasonName: string;
  generatedAt: string;
  status: 'ready' | 'pushed' | 'printed';
}

const ReportList: React.FC = () => {
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    try {
      const res = await axios.get('/api/reports');
      setReports(res.data as ReportRecord[]);
    } catch (error) {
      message.error('获取报告列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleView = (record: ReportRecord) => {
    navigate(`/report/${record.deptId}`);
  };

  const handlePrint = (record: ReportRecord) => {
    window.open(`/report/${record.deptId}?print=true`, '_blank');
  };

  const handlePush = async (record: ReportRecord) => {
    try {
      await axios.post('/api/push', { deptId: record.deptId, type: 'report' });
      message.success('推送成功');
      fetchReports();
    } catch (error) {
      message.error('推送失败');
    }
  };

  const columns = [
    {
      title: '科室名称',
      dataIndex: 'deptName',
      key: 'deptName',
    },
    {
      title: '赛季',
      dataIndex: 'seasonName',
      key: 'seasonName',
    },
    {
      title: '生成时间',
      dataIndex: 'generatedAt',
      key: 'generatedAt',
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const statusMap: Record<string, { color: string; label: string }> = {
          ready: { color: 'blue', label: '待推送' },
          pushed: { color: 'green', label: '已推送' },
          printed: { color: 'purple', label: '已打印' },
        };
        const { color, label } = statusMap[status] || { color: 'default', label: '未知' };
        return <Tag color={color}>{label}</Tag>;
      },
    },
    {
      title: '操作',
      key: 'action',
      render: (_: unknown, record: ReportRecord) => (
        <Space>
          <Button type="link" icon={<EyeOutlined />} onClick={() => handleView(record)}>
            查看
          </Button>
          <Button type="link" icon={<PrinterOutlined />} onClick={() => handlePrint(record)}>
            打印
          </Button>
          <Button type="link" icon={<SendOutlined />} onClick={() => handlePush(record)}>
            推送
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <Table
      columns={columns}
      dataSource={reports}
      rowKey="id"
      loading={loading}
    />
  );
};

export default ReportList;