import React, { useEffect, useState } from 'react';
import { Card, Form, InputNumber, DatePicker, Button, Space, Typography, message, Row, Col, Switch } from 'antd';
import { SaveOutlined, ReloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import axios from 'axios';

const { Title, Text } = Typography;

interface SeasonConfig {
  seasonName: string;
  startDate: string;
  endDate: string;
  baseWeight: number;
  turnoverWeight: number;
  riskWeight: number;
  safeThreshold: number;
  concernThreshold: number;
  dangerThreshold: number;
  autoPush: boolean;
  pushTime: string;
}

const Settings: React.FC = () => {
  const [form] = Form.useForm();
  const [initialLoading, setInitialLoading] = useState(true);

  useEffect(() => {
    fetchConfig();
  }, []);

  const fetchConfig = async () => {
    try {
      const res = await axios.get<SeasonConfig>('/api/season/config');
      const config = res.data;
      form.setFieldsValue({
        ...config,
        startDate: config.startDate ? dayjs(config.startDate) : null,
        endDate: config.endDate ? dayjs(config.endDate) : null,
      });
    } catch (error) {
      message.error('获取配置失败');
    } finally {
      setInitialLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const config = {
        ...values,
        startDate: values.startDate?.format('YYYY-MM-DD'),
        endDate: values.endDate?.format('YYYY-MM-DD'),
      };
      await axios.post('/api/season/config', config);
      message.success('保存成功');
    } catch (error) {
      message.error('保存失败');
    }
  };

  const handleReset = () => {
    form.resetFields();
    fetchConfig();
  };

  const weightSum = Form.useWatch('baseWeight', form) +
    (Form.useWatch('turnoverWeight', form) || 0) +
    (Form.useWatch('riskWeight', form) || 0);

  if (initialLoading) {
    return <Card loading />;
  }

  return (
    <Card
      extra={
        <Space>
          <Button icon={<ReloadOutlined />} onClick={handleReset}>
            重置
          </Button>
          <Button type="primary" icon={<SaveOutlined />} onClick={handleSave}>
            保存配置
          </Button>
        </Space>
      }
      title="赛季规则配置"
    >
      <Form form={form} layout="vertical">
        <Title level={5}>赛季周期</Title>
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item name="startDate" label="赛季开始日期">
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="endDate" label="赛季结束日期">
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>

        <Title level={5}>积分权重配置</Title>
        <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
          三个权重之和必须等于 100
        </Text>
        <Row gutter={16}>
          <Col span={8}>
            <Form.Item
              name="baseWeight"
              label="基础分权重"
              rules={[{ required: true }]}
            >
              <InputNumber min={0} max={100} style={{ width: '100%' }} suffix="%" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="turnoverWeight"
              label="周转效率分权重"
              rules={[{ required: true }]}
            >
              <InputNumber min={0} max={100} style={{ width: '100%' }} suffix="%" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="riskWeight"
              label="风险分权重"
              rules={[{ required: true }]}
            >
              <InputNumber min={0} max={100} style={{ width: '100%' }} suffix="%" />
            </Form.Item>
          </Col>
        </Row>
        {weightSum !== 100 && weightSum !== 0 && (
          <Text type="danger" style={{ display: 'block', marginBottom: 16 }}>
            警告：权重之和为 {weightSum}%，不等于 100%
          </Text>
        )}

        <Title level={5}>保级阈值配置</Title>
        <Row gutter={16}>
          <Col span={8}>
            <Form.Item name="safeThreshold" label="安全线">
              <InputNumber min={0} max={100} style={{ width: '100%' }} suffix="分" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="concernThreshold" label="关注线">
              <InputNumber min={0} max={100} style={{ width: '100%' }} suffix="分" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="dangerThreshold" label="危险线">
              <InputNumber min={0} max={100} style={{ width: '100%' }} suffix="分" />
            </Form.Item>
          </Col>
        </Row>

        <Title level={5}>推送规则</Title>
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item name="autoPush" label="自动推送" valuePropName="checked">
              <Switch />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="pushTime" label="推送时间">
              <InputNumber min={0} max={23} style={{ width: '100%' }} placeholder="小时 (0-23)" />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Card>
  );
};

export default Settings;