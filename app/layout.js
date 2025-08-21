import './globals.css'

export const metadata = {
  title: 'Personal AI Hub - Local AI Tools',
  description: 'Local AI-powered tools for story improvement, image captioning, and more',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  )
}