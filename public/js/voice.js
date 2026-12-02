/**
 * Voice Chat P2P bằng WebRTC (chống vang, lọc ồn, hoạt động trên cả iOS/Android/PC qua HTTPS).
 */
class VoiceChat {
  constructor(socket, onStatusChange) {
    this.socket = socket;
    this.onStatusChange = onStatusChange || (() => {});
    this.pc = null;
    this.localStream = null;
    this.micEnabled = false;
    this.remoteAudio = document.getElementById('remoteAudio');

    this._iceServers = [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ];

    this.socket.on('voiceSignal', (payload) => this._handleSignal(payload));
  }

  _ensurePC() {
    if (this.pc) return this.pc;

    this.pc = new RTCPeerConnection({ iceServers: this._iceServers });

    this.pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.socket.emit('voiceSignal', { type: 'ice', data: e.candidate });
      }
    };

    this.pc.ontrack = (e) => {
      if (this.remoteAudio && e.streams && e.streams[0]) {
        this.remoteAudio.srcObject = e.streams[0];
        this.remoteAudio.play().catch(() => {});
      }
    };

    return this.pc;
  }

  async toggleMic() {
    if (!this.localStream) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        this.onStatusChange({
          enabled: false,
          error: 'Trình duyệt cần mở qua HTTPS (link Render hoặc localhost) mới bật được Mic ạ!'
        });
        return;
      }

      try {
        this.localStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          },
          video: false
        });
      } catch (err) {
        this.onStatusChange({
          enabled: false,
          error: 'Chưa cấp quyền Micro! Đại ka bấm Cho phép (Allow) Micro trên trình duyệt nhé.'
        });
        return;
      }

      this.micEnabled = true;
      const pc = this._ensurePC();
      this.localStream.getTracks().forEach((track) => {
        pc.addTrack(track, this.localStream);
      });

      await this._sendOffer();
      this.onStatusChange({ enabled: true });
      return;
    }

    // Đã có stream -> bật/tắt mute nhanh
    this.micEnabled = !this.micEnabled;
    this.localStream.getAudioTracks().forEach((t) => {
      t.enabled = this.micEnabled;
    });
    this.onStatusChange({ enabled: this.micEnabled });
  }

  async _sendOffer() {
    try {
      const pc = this._ensurePC();
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      this.socket.emit('voiceSignal', { type: 'offer', data: offer });
    } catch {
      // Bỏ qua nếu đang đàm phán song song
    }
  }

  async _handleSignal(payload) {
    if (!payload || !payload.type) return;
    const pc = this._ensurePC();

    try {
      if (payload.type === 'offer') {
        await pc.setRemoteDescription(new RTCSessionDescription(payload.data));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.socket.emit('voiceSignal', { type: 'answer', data: answer });
      } else if (payload.type === 'answer') {
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(payload.data));
        }
      } else if (payload.type === 'ice' && payload.data) {
        await pc.addIceCandidate(new RTCIceCandidate(payload.data));
      }
    } catch {
      // An toàn khi ICE đến sớm hoặc đang reconnect
    }
  }

  reset() {
    if (this.pc) {
      this.pc.close();
      this.pc = null;
    }
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    this.micEnabled = false;
    this.onStatusChange({ enabled: false });
  }
}

window.VoiceChat = VoiceChat;
