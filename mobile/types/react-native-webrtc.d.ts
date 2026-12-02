import type { RTCIceCandidate } from "react-native-webrtc";

declare module "react-native-webrtc" {
  interface RTCPeerConnection {
    onicecandidate: ((event: { candidate: RTCIceCandidate | null }) => void) | null;
  }
}
