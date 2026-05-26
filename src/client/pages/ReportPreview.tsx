import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Button, Space, Typography, message } from 'antd';
import { ArrowLeftOutlined, PrinterOutlined, SendOutlined } from '@ant-design/icons';
import axios from 'axios';

const { Title, Text } = Typography;

const ReportPreview: React.FC = () => {
  const { deptId } = useParams<{ deptId: string }>();
  const navigate = useNavigate();
  const [reportHtml, setReportHtml] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (deptId) {
      fetchReport(deptId);
    }
  }, [deptId]);

  const fetchReport = async (id: string) => {
    try {
      const res = await axios.get(`/api/season/report/${id}`, {
        responseType: 'html',
      });
      setReportHtml(res.data as string);
    } catch (error) {
      message.error('获取报告单失败');
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handlePush = async () => {
    try {
      await axios.post('/api/push', { deptId, type: 'report' });
      message.success('推送成功');
    } catch (error) {
      message.error('推送失败');
    }
  };

  return (
    <div>
      <Card
        loading={loading}
        extra={
          <Space>
            <Button icon={<SendOutlined />} onClick={handlePush}>
              发送到企业微信
            </Button>
            <Button icon={<PrinterOutlined />} onClick={handlePrint}>
              打印
            </Button>
          </Space>
        }
        title={
          <Space>
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>
              返回
            </Button>
            <Title level={4} style={{ margin: 0 }}>
              科室运营赛季报告单
            </Title>
          </Space>
        }
      >
        <Card
          style={{
            background: '#fff',
            border: '1px solid #f0f0f0',
            boxShadow: 'none',
          }}
          bodyStyle={{ padding: 0 }}
        >
          <div
            dangerouslySetInnerHTML={{ __html: reportHtml }}
            style={{
              padding: 24,
              minHeight: 400,
            }}
          />
        </Card>
        <Text type="secondary" style={{ display: 'block', marginTop: 16 }}>
          提示：点击「打印」按钮将调用浏览器打印功能，可选择「另存为PDF」导出报告单。
        </Text>
      </Card>
    </div>
  );
};

export default ReportPreview;