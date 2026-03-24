export const metadata = {
  title: '儿童识字小报生成器',
  description: '帮助家长生成儿童识字小报',
};

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
