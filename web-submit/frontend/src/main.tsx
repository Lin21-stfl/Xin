import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App, ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import Platform from './Platform'
import './styles/theme.css'

const color = (key: string) =>
  getComputedStyle(document.documentElement)
    .getPropertyValue('--' + key)
    .trim()
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ConfigProvider
      locale={zhCN}
      autoInsertSpaceInButton={false}
      theme={{
        token: {
          colorPrimary: color('blue'),
          colorError: color('red'),
          colorText: color('ink'),
          colorBorder: color('edge'),
          colorBgContainer: color('paper'),
          borderRadius: 8,
          fontSize: 15,
          fontFamily: '"Microsoft YaHei",sans-serif',
          controlHeight: 38,
        },
      }}
    >
      <App>
        <BrowserRouter>
          <Platform />
        </BrowserRouter>
      </App>
    </ConfigProvider>
  </React.StrictMode>,
)
