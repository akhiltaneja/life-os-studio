export default {
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
  async redirects() { return [{source:"/coffee",destination:"/",permanent:false}]; },
  async headers() { return [{source:"/:path*",headers:[
    {key:"X-Frame-Options",value:"DENY"},
    {key:"X-Content-Type-Options",value:"nosniff"},
    {key:"Referrer-Policy",value:"no-referrer"},
    {key:"X-Robots-Tag",value:"noindex, nofollow, noarchive"}
  ]}]; }
}
