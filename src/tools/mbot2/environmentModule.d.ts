declare module 'virtual:mbot2-environments' {
  const assets: {
    metadata: import('./environment').EnvironmentMetadata;
    svgUrl: string;
    pngBase64: string;
  }[];
  export default assets;
}
