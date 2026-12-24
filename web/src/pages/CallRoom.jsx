import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useCallContext } from '../contexts/CallContext';
import { authenticatedFetch } from '../utils/auth';
import { API_BASE_URL } from '../config/api';
import { FaPhone, FaVideo, FaMicrophone, FaMicrophoneSlash, FaVideoSlash, FaArrowLeft, FaExclamationTriangle, FaClock, FaCheckCircle, FaExpand, FaBan, FaCopy, FaCheck, FaChevronDown, FaChevronUp, FaSync, FaSignOutAlt, FaInfoCircle, FaShieldAlt, FaUserCheck, FaDesktop, FaComments } from 'react-icons/fa';
import UrbanSetuSpinner from '../components/UrbanSetuSpinner';
import { toast } from 'react-toastify';
import { usePageTitle } from '../hooks/usePageTitle';
import MediaPermissionModal from '../components/MediaPermissionModal';
import MicLevelBar from '../components/MicLevelBar';
import { socket } from '../utils/socket';

export default function CallRoom() {
  const params = useParams();
  const location = useLocation();
  const token = params.token;
  const routeCallType = params.type || (location.pathname.includes('/call/video') ? 'video' : location.pathname.includes('/call/audio') ? 'audio' : null);
  const navigate = useNavigate();
  const { currentUser } = useSelector((state) => state.user);

  const {
    callState,
    activeCall,
    startLinkCallWaiting,
    joinCallViaLink,
    endCall,
    localStream,
    setLocalStream,
    isMuted,
    isVideoEnabled,
    toggleMute,
    toggleVideo,
    availableCameras,
    currentCameraId,
    availableMicrophones,
    availableSpeakers,
    currentMicrophoneId,
    currentSpeakerId,
    enumerateCameras,
    enumerateAudioDevices,
    switchCamera,
    switchMicrophone,
    switchSpeaker,
    callDuration,
    isMinimized,
    setIsMinimized
  } = useCallContext();

  const [loading, setLoading] = useState(true);
  const [callData, setCallData] = useState(null);
  const [error, setError] = useState(null);
  const [joining, setJoining] = useState(false);
  const [participantInLobby, setParticipantInLobby] = useState(false);
  const [participantJoined, setParticipantJoined] = useState(false);
  const [callerInRoom, setCallerInRoom] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [permissionType, setPermissionType] = useState('video');
  const [linkTimeLeft, setLinkTimeLeft] = useState(null); // null = not computed yet, 0 = expired
  const [linkExpired, setLinkExpired] = useState(false);
  const [multiDeviceError, setMultiDeviceError] = useState(null);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [showPreCallAudioMenu, setShowPreCallAudioMenu] = useState(false);
  const [showPreCallCameraMenu, setShowPreCallCameraMenu] = useState(false);
  const [isSwitchingPreviewCam, setIsSwitchingPreviewCam] = useState(false);
  const [showCallInfoModal, setShowCallInfoModal] = useState(false);
  const [showInlineCallInfo, setShowInlineCallInfo] = useState(false);
  const [infoRoleTab, setInfoRoleTab] = useState('mine'); // 'mine' | 'other'
  const [roomWaitSeconds, setRoomWaitSeconds] = useState(0);
  const localVideoRef = useRef(null);
  const supportsSetSinkId = typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype;
  const localStreamRef = useRef(null);
  const callStateRef = useRef(null);
  const callerInRoomRef = useRef(false);
  const prevCallStateRef = useRef(null);
  const linkCountdownRef = useRef(null);
  const notifiedParticipantInLobbyRef = useRef(false);
  const notifiedHostReadyRef = useRef(false);

  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);

  useEffect(() => {
    callerInRoomRef.current = callerInRoom;
  }, [callerInRoom]);

  // Dynamic page title
  const isVideoCall = (callData?.callType || routeCallType) === 'video';
  const callTypeLabel = isVideoCall ? 'Video Call' : 'Audio Call';
  const otherPartyName = callData ? (callData.isCaller ? callData.receiverName : callData.callerName) : '';
  const pageTitle = otherPartyName 
    ? `${callTypeLabel} with ${otherPartyName}` 
    : `${callTypeLabel} Room`;
  usePageTitle(pageTitle);

  // Attach local stream to video ref if available during preview (and on video toggle / cam switch)
  useEffect(() => {
    if (localVideoRef.current && localStream && localVideoRef.current.srcObject !== localStream) {
      localVideoRef.current.srcObject = localStream;
      localVideoRef.current.play().catch(() => {});
    }
  }, [localStream, isVideoEnabled]);

  // Enumerate mic, speaker & camera options as soon as preview media permission is granted
  useEffect(() => {
    if (!localStream) return;
    enumerateAudioDevices();
    if (isVideoCall) {
      enumerateCameras();
    }
  }, [localStream, isVideoCall, enumerateAudioDevices, enumerateCameras]);

  // Cycle camera quickly on pre-call preview (handy on mobile phones)
  const handlePreviewCameraCycle = (e) => {
    if (e) e.stopPropagation();
    if (!availableCameras || availableCameras.length < 2) return;
    setIsSwitchingPreviewCam(true);
    const currentIdx = availableCameras.findIndex(c => c.deviceId === currentCameraId);
    const nextCam = availableCameras[(currentIdx + 1) % availableCameras.length];
    if (nextCam) {
      switchCamera(nextCam.deviceId, 'video');
    }
    setTimeout(() => setIsSwitchingPreviewCam(false), 600);
  };

  // Auto-reset joining state and sync presence state on callState transition
  useEffect(() => {
    if (callState === 'active' || callState === 'ended' || !callState) {
      setJoining(false);
    }
    if (callState === 'active') {
      setParticipantJoined(true);
      setCallerInRoom(true);
    }
  }, [callState]);

  // AUTO-NAVIGATE on call end: When callState transitions to 'ended' or null after being 'active',
  // navigate away from CallRoom to the chatbox. This prevents re-entering the waiting room.
  useEffect(() => {
    const prev = prevCallStateRef.current;
    prevCallStateRef.current = callState;

    // If call was active and now it's ended or cleared, navigate to chatbox
    if (prev === 'active' && (callState === 'ended' || callState === null)) {
      const targetApptId = callData?.appointmentId || activeCall?.appointmentId;
      // Small delay to allow cleanup, then navigate
      const navTimer = setTimeout(() => {
        if (targetApptId) {
          navigate(`/user/my-appointments/chat/${targetApptId}?chatopen=true`);
        } else {
          navigate('/user/my-appointments');
        }
      }, 300);
      return () => clearTimeout(navTimer);
    }
  }, [callState]);

  // Countdown timer for link expiry
  useEffect(() => {
    if (!callData?.expiresAt) return;
    const expiresAtMs = new Date(callData.expiresAt).getTime();

    const update = () => {
      const remaining = Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000));
      setLinkTimeLeft(remaining);
      if (remaining <= 0) {
        setLinkExpired(true);
        if (linkCountdownRef.current) {
          clearInterval(linkCountdownRef.current);
          linkCountdownRef.current = null;
        }
      }
    };
    update();
    linkCountdownRef.current = setInterval(update, 1000);

    return () => {
      if (linkCountdownRef.current) {
        clearInterval(linkCountdownRef.current);
        linkCountdownRef.current = null;
      }
    };
  }, [callData?.expiresAt]);

  // Track how long the current user has been waiting inside the room (pre-call)
  useEffect(() => {
    if (!callData || callState === 'active' || linkExpired) return;
    const waitInterval = setInterval(() => {
      setRoomWaitSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(waitInterval);
  }, [callData, callState, linkExpired]);

  // Close Call Info modal on Escape
  useEffect(() => {
    if (!showCallInfoModal) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setShowCallInfoModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCallInfoModal]);

  // Listen for link expired + multi-device error socket events
  useEffect(() => {
    if (!socket || !callData?.callId) return;

    const handleLinkExpiredInRoom = (data) => {
      if (data?.callId === callData?.callId) {
        console.log('[CallRoom] Link expired event received');
        setLinkExpired(true);
        setLinkTimeLeft(0);
        if (linkCountdownRef.current) {
          clearInterval(linkCountdownRef.current);
          linkCountdownRef.current = null;
        }
        toast.error('This call link has expired.');
      }
    };

    const handleCallError = (data) => {
      if (data?.message && (
        data.message.includes('already joined') ||
        data.message.includes('already waiting') ||
        data.message.includes('another device')
      )) {
        console.log('[CallRoom] Multi-device error:', data.message);
        setMultiDeviceError(data.message);
        setJoining(false);
      }
    };

    socket.on('call-link-expired', handleLinkExpiredInRoom);
    socket.on('call-error', handleCallError);

    return () => {
      socket.off('call-link-expired', handleLinkExpiredInRoom);
      socket.off('call-error', handleCallError);
    };
  }, [callData?.callId]);

  // Sync initial presence from callData (covers BOTH directions: host-first and joiner-first)
  useEffect(() => {
    if (callData?.isCaller) {
      setCallerInRoom(true);
      if (callData.isReceiverInRoom) {
        setParticipantInLobby(true);
      }
    } else if (callData) {
      setCallerInRoom(!!(callData.isCallerWaiting || callData.callerInRoom));
    }
  }, [callData]);

  // Listen for presence / joined events (2-way lobby sync)
  useEffect(() => {
    if (!socket || !callData?.callId) return;

    // Joiner announces presence to room (identifying as non-caller)
    if (!callData.isCaller) {
      socket.emit('call-link-presence', { callId: callData.callId, token, isCaller: false });
    }

    const handleParticipantJoined = (data) => {
      if (data?.callId === callData?.callId || data?.token === token) {
        console.log('[CallRoom] Participant joined event:', data);
        if (callData.isCaller) {
          setParticipantInLobby(true);
          setParticipantJoined(true);
          toast.success(`${data?.receiverName || callData.receiverName || 'Participant'} joined the call! Connecting...`);
        } else {
          setCallerInRoom(true);
        }
      }
    };

    const handleCallerWaiting = (data) => {
      if (data?.callId === callData?.callId || data?.token === token) {
        if (callStateRef.current === 'active') return;
        if (!callData.isCaller) {
          const wasInRoom = callerInRoomRef.current;
          if (!wasInRoom) {
            console.log('[CallRoom] Caller waiting event:', data);
            setCallerInRoom(true);
            // Re-announce presence ONCE when host transitions into the room (breaks ping-pong loop!)
            socket.emit('call-link-presence', { callId: callData.callId, token, isCaller: false });
          }
          if (!notifiedHostReadyRef.current) {
            notifiedHostReadyRef.current = true;
            toast.info(`${data?.callerName || callData.callerName || 'Host'} is ready in the room. You can join now.`);
          }
        }
      }
    };

    const handlePresence = (data) => {
      if (data?.callId === callData?.callId || data?.token === token) {
        console.log('[CallRoom] Presence event:', data);
        if (callData.isCaller && !data?.isCaller) {
          setParticipantInLobby(true);
          if (!notifiedParticipantInLobbyRef.current) {
            notifiedParticipantInLobbyRef.current = true;
            toast.info(`${data?.username || callData.receiverName || 'Participant'} is in the waiting room.`);
          }
        } else if (!callData.isCaller && data?.isCaller) {
          setCallerInRoom(true);
          if (!notifiedHostReadyRef.current) {
            notifiedHostReadyRef.current = true;
            toast.info(`${data?.username || callData.callerName || 'Host'} is ready in the room.`);
          }
        }
      }
    };

    const handlePresenceLeave = (data) => {
      if (data?.callId === callData?.callId) {
        if (callStateRef.current === 'active') return;
        if (callData.isCaller && !data?.isCaller) {
          setParticipantInLobby(false);
          setParticipantJoined(false);
          notifiedParticipantInLobbyRef.current = false;
          toast.info(`${data?.username || callData.receiverName || 'Participant'} left the waiting room.`);
        } else if (!callData.isCaller && data?.isCaller) {
          setCallerInRoom(false);
          notifiedHostReadyRef.current = false;
          toast.info(`${data?.username || callData.callerName || 'Host'} left the waiting room.`);
        }
      }
    };

    // Handle host leaving / call cancelled while joiner is in CallRoom
    const handleCallCancelled = (data) => {
      if (data?.callId === callData?.callId) {
        if (callStateRef.current === 'active') {
          return;
        }
        console.log('[CallRoom] Call cancelled by host:', data);
        setCallerInRoom(false);
        notifiedHostReadyRef.current = false;
        toast.info(`${callData?.callerName || 'The host'} left the waiting room.`);
      }
    };

    const handleCallEnded = (data) => {
      if (data?.callId === callData?.callId) {
        console.log('[CallRoom] Call ended:', data);
        setCallerInRoom(false);
      }
    };

    socket.on('call-link-joined', handleParticipantJoined);
    socket.on('call-link-waiting', handleCallerWaiting);
    socket.on('call-link-presence', handlePresence);
    socket.on('call-link-presence-leave', handlePresenceLeave);
    socket.on('call-cancelled', handleCallCancelled);
    socket.on('call-ended', handleCallEnded);

    return () => {
      socket.off('call-link-joined', handleParticipantJoined);
      socket.off('call-link-waiting', handleCallerWaiting);
      socket.off('call-link-presence', handlePresence);
      socket.off('call-link-presence-leave', handlePresenceLeave);
      socket.off('call-cancelled', handleCallCancelled);
      socket.off('call-ended', handleCallEnded);
      if (callStateRef.current !== 'active' && callStateRef.current !== 'link-joining') {
        socket.emit('call-link-presence-leave', { callId: callData.callId, isCaller: !!callData.isCaller });
      }
    };
  }, [callData, token]);

  // Validate token on mount
  useEffect(() => {
    let isMounted = true;

    const validateToken = async () => {
      if (!token) {
        setError('No call token provided.');
        setLoading(false);
        return;
      }

      try {
        const response = await authenticatedFetch(`${API_BASE_URL}/api/calls/link/${token}`);
        const data = await response.json();

        if (!isMounted) return;

        if (response.ok && data.valid) {
          setCallData(data);
          // If the user is the caller, (re-)start waiting & acquire media
          // Skip if we're already waiting or in an active WebRTC call for THIS callId
          const isAlreadyInThisCall =
            activeCall?.callId === data.callId &&
            (callState === 'active' || callState === 'link-waiting');
          if (data.isCaller && !isAlreadyInThisCall) {
            try {
              await startLinkCallWaiting(
                data.callId,
                token,
                data.callType,
                data.appointmentId,
                data.receiverId,
                {
                  callerId: data.callerId,
                  callerName: data.callerName,
                  receiverName: data.receiverName
                }
              );
            } catch (err) {
              console.error('Failed to start waiting stream:', err);
              if (err?.isPermissionDenied || err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
                setPermissionType(data.callType === 'video' ? 'video' : 'microphone');
                setShowPermissionModal(true);
              }
            }
          } else if (!data.isCaller && !localStream) {
            // For Joiner (Receiver): Acquire media preview on mount to verify permissions & show preview
            // Test permissions individually for precise error reporting
            const isVideo = data.callType === 'video';
            let micOk = false;
            let camOk = false;
            let testMicStream = null;
            let testCamStream = null;

            try {
              testMicStream = await navigator.mediaDevices.getUserMedia({ audio: true });
              micOk = true;
            } catch (e) {
              console.warn('[CallRoom] Joiner mic permission denied:', e.name);
            }

            if (isVideo) {
              try {
                testCamStream = await navigator.mediaDevices.getUserMedia({ video: true });
                camOk = true;
              } catch (e) {
                console.warn('[CallRoom] Joiner camera permission denied:', e.name);
              }
            } else {
              camOk = true; // Not needed for audio
            }

            // Cleanup test streams
            if (testMicStream) testMicStream.getTracks().forEach(t => t.stop());
            if (testCamStream) testCamStream.getTracks().forEach(t => t.stop());

            if (micOk && camOk) {
              // Both granted — acquire combined stream
              try {
                const constraints = { audio: true, video: isVideo };
                const stream = await navigator.mediaDevices.getUserMedia(constraints);
                if (isMounted) {
                  if (isMuted) {
                    stream.getAudioTracks().forEach(t => { t.enabled = false; });
                  }
                  if (!isVideoEnabled && isVideo) {
                    stream.getVideoTracks().forEach(t => { t.enabled = false; });
                  }
                  setLocalStream(stream);
                  setShowPermissionModal(false);
                } else {
                  stream.getTracks().forEach(t => t.stop());
                }
              } catch (combinedErr) {
                console.warn('[CallRoom] Joiner combined stream error:', combinedErr);
                if (isMounted) {
                  setPermissionType(isVideo ? 'video' : 'microphone');
                  setShowPermissionModal(true);
                }
              }
            } else if (isMounted) {
              // Set precise permission type
              if (!micOk && (!camOk && isVideo)) {
                setPermissionType('video'); // Both denied
              } else if (!micOk) {
                setPermissionType('microphone');
              } else {
                setPermissionType('camera');
              }
              setShowPermissionModal(true);
            }
          }
        } else {
          setError(data.message || 'Invalid or expired call link.');
        }
      } catch (err) {
        console.error('Error validating call link:', err);
        if (isMounted) {
          setError('Failed to load call room. Please check your connection.');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    validateToken();

    return () => {
      isMounted = false;
    };
  }, [token]);

  // Add beforeunload event listener to prompt user if they try to close/reload during an active/waiting call
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (callState === 'link-waiting' || callState === 'link-joining' || callState === 'active') {
        e.preventDefault();
        e.returnValue = 'Are you sure you want to leave the call room?';
        return 'Are you sure you want to leave the call room?';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [callState]);

  // Ensure media tracks are stopped when actually unmounting CallRoom outside an active call
  // (Uses refs + [] deps so changing localStream never kills an active call's tracks.)
  useEffect(() => {
    return () => {
      if (callStateRef.current !== 'active' && localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(track => {
          track.stop();
          track.enabled = false;
        });
      }
    };
  }, []);

  const checkAndRetryMedia = async () => {
    if (!callData) return;
    const isVideo = callData.callType === 'video';

    // Test permissions individually to determine precisely which is denied
    let micGranted = false;
    let camGranted = false;
    let micStream = null;
    let camStream = null;

    // Test microphone
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micGranted = true;
    } catch (e) {
      console.warn('[CallRoom] Mic permission denied:', e.name);
    }

    // Test camera (only for video calls)
    if (isVideo) {
      try {
        camStream = await navigator.mediaDevices.getUserMedia({ video: true });
        camGranted = true;
      } catch (e) {
        console.warn('[CallRoom] Camera permission denied:', e.name);
      }
    } else {
      camGranted = true; // Not needed for audio calls
    }

    // Cleanup test streams
    if (micStream) micStream.getTracks().forEach(t => t.stop());
    if (camStream) camStream.getTracks().forEach(t => t.stop());

    if (micGranted && camGranted) {
      // Both granted — acquire combined stream
      try {
        const constraints = { audio: true, video: isVideo };
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (isMuted) {
          stream.getAudioTracks().forEach(t => { t.enabled = false; });
        }
        if (!isVideoEnabled && isVideo) {
          stream.getVideoTracks().forEach(t => { t.enabled = false; });
        }
        setLocalStream(stream);
        setShowPermissionModal(false);
        toast.success('Media permissions granted!');

        // If this is the host (caller) and not yet in waiting state, start waiting now
        if (callData.isCaller && (!callState || callState === null)) {
          try {
            await startLinkCallWaiting(
              callData.callId,
              token,
              callData.callType,
              callData.appointmentId,
              callData.receiverId,
              {
                callerId: callData.callerId,
                callerName: callData.callerName,
                receiverName: callData.receiverName
              }
            );
          } catch (e) {
            console.warn('[CallRoom] Failed to start waiting after permission grant:', e);
          }
        }
      } catch (err) {
        console.warn('[CallRoom] Combined stream failed despite individual grants:', err);
        setPermissionType(isVideo ? 'video' : 'microphone');
        setShowPermissionModal(true);
      }
    } else {
      // Set precise permission type based on what's denied
      if (!micGranted && (!camGranted && isVideo)) {
        setPermissionType('video'); // Both denied — shows "Allow camera and microphone"
      } else if (!micGranted) {
        setPermissionType('microphone');
      } else {
        setPermissionType('camera');
      }
      setShowPermissionModal(true);
    }
  };

  // Handle Join button click for the receiver — keep joining=true until callState transitions
  // to 'active'/'ended'/null (handled by useEffect above) or an error occurs.
  const handleJoinCall = async () => {
    if (!callData || joining || callState === 'link-joining') return;
    setJoining(true);
    try {
      await joinCallViaLink(
        callData.callId,
        token,
        callData.callType,
        callData.appointmentId,
        callData.callerId,
        {
          callerId: callData.callerId,
          callerName: callData.callerName,
          receiverName: callData.receiverName
        }
      );
    } catch (err) {
      console.error('Failed to join call:', err);
      setJoining(false);
      if (err?.isPermissionDenied || err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setPermissionType(callData.callType === 'video' ? 'video' : 'microphone');
        setShowPermissionModal(true);
      } else {
        toast.error('Failed to join call. Please check device permissions.');
      }
    }
  };

  const performLeaveAndNavigate = async () => {
    const targetApptId = callData?.appointmentId || activeCall?.appointmentId;
    setIsLeaving(true);
    setShowLeaveConfirm(false);
    try {
      if (callState === 'link-waiting' || callState === 'link-joining' || callState === 'active') {
        await endCall();
      } else if (localStream) {
        localStream.getTracks().forEach(track => {
          track.stop();
          track.enabled = false;
        });
        if (typeof setLocalStream === 'function') {
          setLocalStream(null);
        }
      }
    } catch (err) {
      console.error('[CallRoom] Navigation cleanup error:', err);
    } finally {
      setIsLeaving(false);
      // If call was active, let Call Session Summary render before auto-navigating
      if (callState !== 'active') {
        if (targetApptId) {
          navigate(`/user/my-appointments/chat/${targetApptId}?chatopen=true`);
        } else {
          navigate('/user/my-appointments');
        }
      }
    }
  };

  // Prompt confirmation before leaving if a call is active, joining, or either party is in the valid waiting room
  const handleBackToAppointments = () => {
    if (error || multiDeviceError || linkExpired) {
      performLeaveAndNavigate();
      return;
    }
    if (callData || callState === 'active' || callState === 'link-joining' || callState === 'link-waiting') {
      setShowLeaveConfirm(true);
      return;
    }
    performLeaveAndNavigate();
  };

  const handleCopyInviteLink = () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url).then(() => {
      setLinkCopied(true);
      toast.success('Call link copied to clipboard!');
      setTimeout(() => setLinkCopied(false), 2000);
    }).catch(() => toast.error('Failed to copy link'));
  };

  const renderLeaveConfirmModal = () => {
    if (!showLeaveConfirm) return null;
    const isActiveNow = callState === 'active';
    return (
      <div className="fixed inset-0 z-[10050] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-[fadeIn_0.2s_ease-out]">
        <div className="bg-slate-900 border border-slate-700/80 rounded-2xl p-6 max-w-sm w-full shadow-2xl text-center">
          <div className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4 ${
            isActiveNow ? 'bg-red-500/15 text-red-400 border border-red-500/30' : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
          }`}>
            <FaExclamationTriangle className="text-2xl" />
          </div>
          <h3 className="text-lg font-bold text-slate-100 mb-2">
            {isActiveNow ? 'End Call & Leave?' : 'Leave Call Room?'}
          </h3>
          <p className="text-sm text-slate-400 mb-6 leading-relaxed">
            {isActiveNow
              ? `Going back to appointments will end your active call with ${otherPartyName || 'the participant'}.`
              : callData?.isCaller
                ? `Leaving now will stop waiting for ${otherPartyName || 'the participant'}. Your link will remain valid until it expires.`
                : `Leaving now will exit the call room with ${otherPartyName || 'the host'}. You can rejoin anytime before the link expires.`}
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowLeaveConfirm(false)}
              className="flex-1 py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-xl border border-slate-700 transition-all active:scale-95 text-sm"
            >
              Stay in {isActiveNow ? 'Call' : 'Room'}
            </button>
            <button
              onClick={performLeaveAndNavigate}
              disabled={isLeaving}
              className="flex-1 py-2.5 px-4 bg-red-600 hover:bg-red-500 text-white font-semibold rounded-xl transition-all active:scale-95 text-sm shadow-lg"
            >
              {isActiveNow ? 'End & Leave' : 'Leave Room'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-4">
        <UrbanSetuSpinner size="lg" />
        <p className="mt-4 text-slate-400 font-medium">Validating call room...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-6">
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-8 max-w-md w-full text-center shadow-2xl">
          <div className="w-16 h-16 bg-red-500/20 text-red-400 rounded-full flex items-center justify-center mx-auto mb-4">
            <FaExclamationTriangle className="text-3xl" />
          </div>
          <h2 className="text-2xl font-bold text-slate-100 mb-2">Unable to Join Call</h2>
          <p className="text-slate-400 mb-6">{error}</p>
          <button
            onClick={handleBackToAppointments}
            className="w-full py-3 bg-teal-600 hover:bg-teal-500 text-white font-semibold rounded-xl transition-all shadow-lg flex items-center justify-center gap-2"
          >
            <FaArrowLeft /> Return to Appointments
          </button>
        </div>
      </div>
    );
  }

  const isCaller = callData?.isCaller;
  const isCallActive = callState === 'active';

  // Format countdown helper
  const formatCountdown = (seconds) => {
    if (seconds === null || seconds === undefined) return '';
    if (seconds >= 3600) return `${Math.floor(seconds / 3600)}h ${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')}m`;
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  };

  const formatDateTime = (value) => {
    if (!value) return 'Not available';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return 'Not available';
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  };

  const formatScheduledDate = (dateVal, timeVal) => {
    if (!dateVal && !timeVal) return null;
    if (!dateVal) return timeVal;
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return timeVal || null;
    const datePart = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    return timeVal ? `${datePart} at ${timeVal}` : datePart;
  };

  const scheduledLabel = formatScheduledDate(callData?.appointmentDate, callData?.appointmentTime);
  const appointmentChatUrl = callData?.appointmentId
    ? `/user/my-appointments/chat/${callData.appointmentId}?chatopen=true`
    : '/user/my-appointments';

  const renderCallInfoModal = () => {
    if (!showCallInfoModal || !callData) return null;

    const viewingHostGuide = infoRoleTab === 'mine' ? isCaller : !isCaller;
    const roleLabel = isCaller ? 'Host (Caller)' : 'Joiner (Participant)';
    const hostName = isCaller ? (currentUser?.username || callData.callerName) : callData.callerName;
    const joinerName = isCaller ? callData.receiverName : (currentUser?.username || callData.receiverName);

    return (
      <div
        className="fixed inset-0 z-[10040] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-[fadeIn_0.2s_ease-out]"
        onClick={() => setShowCallInfoModal(false)}
      >
        <div
          className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-lg max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden text-left"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Header */}
          <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-900/95">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-400 flex items-center justify-center flex-shrink-0">
                <FaInfoCircle className="text-lg" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-100 truncate">Call Info & Waiting Guide</h3>
                <p className="text-[11px] text-slate-400 truncate">
                  Your role: <span className="text-teal-300 font-semibold">{roleLabel}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowCallInfoModal(false)}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
              aria-label="Close call info"
            >
              <span className="text-lg leading-none">×</span>
            </button>
          </div>

          {/* Scrollable Content */}
          <div className="p-5 overflow-y-auto space-y-4 text-xs sm:text-sm">
            {/* Call Summary Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
                <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-0.5">Call Type</p>
                <p className="text-slate-100 font-semibold flex items-center gap-1.5">
                  {callData.callType === 'video' ? <FaVideo className="text-teal-400 text-xs" /> : <FaPhone className="text-teal-400 text-xs" />}
                  {callData.callType === 'video' ? 'Video Call' : 'Audio Call'}
                </p>
              </div>
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
                <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-0.5">
                  {isCallActive ? 'Active Duration' : 'Time Waiting'}
                </p>
                <p className="text-slate-100 font-semibold tabular-nums flex items-center gap-1.5">
                  <FaClock className={isCallActive ? 'text-emerald-400 text-xs' : 'text-amber-400 text-xs'} />
                  {isCallActive ? formatCountdown(callDuration) : formatCountdown(roomWaitSeconds)}
                </p>
              </div>
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
                <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-0.5">Link Valid For</p>
                <p className={`font-semibold tabular-nums ${
                  linkTimeLeft !== null && linkTimeLeft <= 300 ? 'text-red-400' : 'text-blue-300'
                }`}>
                  {linkTimeLeft !== null ? `${formatCountdown(linkTimeLeft)} left` : '24 hours'}
                </p>
              </div>
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
                <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-0.5">Expires At</p>
                <p className="text-slate-200 font-medium text-xs">{formatDateTime(callData.expiresAt)}</p>
              </div>
            </div>

            {/* Participants & Property */}
            <div className="bg-slate-800/50 border border-slate-700/60 rounded-xl p-3.5 space-y-2 text-xs">
              {callData.propertyName && (
                <div className="flex items-start justify-between gap-3">
                  <span className="text-slate-400">Property</span>
                  <span className="text-slate-100 font-semibold text-right">{callData.propertyName}</span>
                </div>
              )}
              {scheduledLabel && (
                <div className="flex items-start justify-between gap-3">
                  <span className="text-slate-400">Scheduled</span>
                  <span className="text-slate-100 font-medium text-right">{scheduledLabel}</span>
                </div>
              )}
              <div className="flex items-start justify-between gap-3">
                <span className="text-slate-400">Host</span>
                <span className="text-slate-100 font-medium text-right">
                  {hostName} {isCaller && <span className="text-teal-400">(You)</span>}
                </span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <span className="text-slate-400">Joiner</span>
                <span className="text-slate-100 font-medium text-right">
                  {joinerName} {!isCaller && <span className="text-teal-400">(You)</span>}
                </span>
              </div>
              {callData.createdAt && (
                <div className="flex items-start justify-between gap-3">
                  <span className="text-slate-400">Link Created</span>
                  <span className="text-slate-300 text-right">{formatDateTime(callData.createdAt)}</span>
                </div>
              )}
              <div className="flex items-start justify-between gap-3">
                <span className="text-slate-400">Call ID</span>
                <span className="text-slate-400 font-mono text-[10px] text-right break-all">{callData.callId}</span>
              </div>
            </div>

            {/* Wait Time Policy Banner */}
            <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl p-3.5 text-xs leading-relaxed">
              <p className="font-bold text-amber-300 flex items-center gap-1.5 mb-1">
                <FaClock className="text-xs" /> How Long Should You Wait?
              </p>
              <p className="text-slate-200/90">
                There is <strong>no automatic waiting-room kick timer</strong> — this link stays valid for <strong>24 hours</strong> from creation
                {linkTimeLeft !== null ? ` (${formatCountdown(linkTimeLeft)} remaining)` : ''}.
                If the other party hasn&apos;t joined after <strong>5–10 minutes</strong>, send a quick message in Appointment Chat or copy and re-share the invite link.
              </p>
            </div>

            {/* Role Toggle Tabs */}
            <div className="flex bg-slate-950/80 p-1 rounded-xl border border-slate-800 gap-1">
              <button
                type="button"
                onClick={() => setInfoRoleTab('mine')}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                  infoRoleTab === 'mine'
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <FaUserCheck className="text-[11px]" /> {isCaller ? 'Your Host Guide' : 'Your Joiner Guide'}
              </button>
              <button
                type="button"
                onClick={() => setInfoRoleTab('other')}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                  infoRoleTab === 'other'
                    ? 'bg-slate-700 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {isCaller ? 'Joiner Side Info' : 'Host Side Info'}
              </button>
            </div>

            {/* Role-Specific Instructions */}
            {viewingHostGuide ? (
              <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-3.5 space-y-2 text-xs text-slate-300 leading-relaxed">
                <p className="font-bold text-teal-300">Host (Caller) Instructions</p>
                <ul className="space-y-1.5 list-disc list-inside text-slate-300">
                  <li><strong>Keep this tab open</strong> while waiting — your connection unlocks the <em>Join Call Now</em> button for {joinerName || 'the joiner'}.</li>
                  <li>You will receive an instant status update &amp; toast as soon as they enter the waiting room and when they connect.</li>
                  <li>If you leave before they join, <strong>waiting stops immediately</strong>, but the link remains valid until {formatDateTime(callData.expiresAt)} so you can re-enter anytime.</li>
                  <li>If a call ends early before expiry, the same link automatically resets and can be reused.</li>
                  <li>Share the invite link again via the <strong>Copy Call Invite Link</strong> button if they haven&apos;t seen the email.</li>
                </ul>
              </div>
            ) : (
              <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-3.5 space-y-2 text-xs text-slate-300 leading-relaxed">
                <p className="font-bold text-blue-300">Joiner (Participant) Instructions</p>
                <ul className="space-y-1.5 list-disc list-inside text-slate-300">
                  <li>Wait in this room until {hostName || 'the host'} enters — <strong>no need to refresh</strong>; the <em>Join Call Now</em> button enables automatically in real time.</li>
                  <li>Use the preview above to check your microphone{callData.callType === 'video' ? ', camera,' : ''} and speaker before joining.</li>
                  <li>If the host leaves while you&apos;re waiting, you can stay here or return anytime before {formatDateTime(callData.expiresAt)}.</li>
                  <li>Your presence alerts the host immediately once you open the room so they know you&apos;re ready.</li>
                  <li>Message {hostName || 'the host'} in Appointment Chat if they haven&apos;t entered within 5–10 minutes.</li>
                </ul>
              </div>
            )}

            {/* Controls, Security & Rules */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 space-y-1.5">
                <p className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <FaDesktop className="text-teal-400 text-[11px]" /> Controls &amp; Devices
                </p>
                <p className="text-slate-400 leading-relaxed">
                  Mute/unmute mic, switch mic/speaker{callData.callType === 'video' ? ', switch camera, toggle video, and share screen' : ''} during the call. Only <strong>one active tab/device</strong> per user is allowed.
                </p>
              </div>
              <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 space-y-1.5">
                <p className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <FaShieldAlt className="text-emerald-400 text-[11px]" /> Access &amp; Privacy
                </p>
                <p className="text-slate-400 leading-relaxed">
                  Private to the <strong>2 appointment participants only</strong>. Media streams directly peer-to-peer (WebRTC). Call status &amp; duration are logged to your appointment history.
                </p>
              </div>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-900/95 flex items-center justify-between gap-2.5 flex-wrap">
            <a
              href={appointmentChatUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded-xl text-xs font-semibold transition-all"
              title="Opens in a new tab so you don't disconnect"
            >
              <FaComments className="text-teal-400" /> Open Chat (New Tab)
            </a>
            <button
              type="button"
              onClick={() => setShowCallInfoModal(false)}
              className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold transition-all shadow-sm"
            >
              Got It
            </button>
          </div>
        </div>
      </div>
    );
  };

  // =============================================
  // MULTI-DEVICE ERROR VIEW
  // =============================================
  if (multiDeviceError) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-6">
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-8 max-w-md w-full text-center shadow-2xl">
          <div className="w-16 h-16 bg-amber-500/20 text-amber-400 rounded-full flex items-center justify-center mx-auto mb-4">
            <FaBan className="text-3xl" />
          </div>
          <h2 className="text-2xl font-bold text-slate-100 mb-2">Already Active Elsewhere</h2>
          <p className="text-slate-400 mb-6">{multiDeviceError}</p>
          <p className="text-slate-500 text-sm mb-6">Please close the other tab or device first, then try again.</p>
          <button
            onClick={handleBackToAppointments}
            className="w-full py-3 bg-teal-600 hover:bg-teal-500 text-white font-semibold rounded-xl transition-all shadow-lg flex items-center justify-center gap-2"
          >
            <FaArrowLeft /> Return to Appointments
          </button>
        </div>
      </div>
    );
  }

  // =============================================
  // ACTIVE CALL VIEW — minimal "In Call" UI
  // =============================================
  if (isCallActive && activeCall?.callId === callData?.callId) {
    return (
      <div className="min-h-[100dvh] bg-slate-950 text-white flex flex-col items-center justify-center p-3 sm:p-6 relative overflow-hidden">
        {/* Background ambient */}
        <div className="absolute -top-40 -left-40 w-72 sm:w-96 h-72 sm:h-96 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-40 -right-40 w-72 sm:w-96 h-72 sm:h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="w-full max-w-md flex flex-col items-center relative z-10">
          {/* Top Bar */}
          <div className="w-full flex items-center justify-between mb-4 px-1 gap-2">
            <button
              onClick={handleBackToAppointments}
              className="py-2 px-3 bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700/60 rounded-xl text-slate-300 transition-all flex items-center gap-2 text-xs font-medium shadow-md active:scale-95"
            >
              <FaArrowLeft /> Back to Appointments
            </button>
            <button
              type="button"
              onClick={() => { setInfoRoleTab('mine'); setShowCallInfoModal(true); }}
              className="py-2 px-3 bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700/60 rounded-xl text-teal-300 transition-all flex items-center gap-1.5 text-xs font-medium shadow-md active:scale-95"
              title="Call details & guide"
            >
              <FaInfoCircle /> <span>Call Info</span>
            </button>
          </div>

          {/* In Call Card */}
          <div className="w-full bg-slate-900/95 border border-emerald-500/20 rounded-2xl sm:rounded-3xl p-6 sm:p-10 backdrop-blur-xl shadow-2xl flex flex-col items-center text-center">
            {/* Active indicator */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/30 rounded-full text-xs font-semibold text-emerald-400 mb-6 animate-pulse">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
              <span>Call Active</span>
            </div>

            {/* Avatar */}
            <div className="w-20 h-20 sm:w-24 sm:h-24 bg-slate-800 rounded-full flex items-center justify-center text-2xl sm:text-3xl font-bold text-teal-400 border-2 border-emerald-500/30 mb-4 shadow-lg shadow-emerald-500/10">
              {otherPartyName?.[0]?.toUpperCase() || 'U'}
            </div>

            <h2
              className="text-lg sm:text-xl font-bold text-slate-100 mb-1 max-w-full truncate px-2"
              title={`In call with ${otherPartyName || 'Participant'}`}
            >
              In call with {otherPartyName || 'Participant'}
            </h2>

            {/* Call type + duration */}
            <div className="flex items-center gap-3 text-sm text-slate-400 mb-6">
              <span className="flex items-center gap-1.5">
                {callData?.callType === 'video' ? <FaVideo className="text-teal-400" /> : <FaPhone className="text-teal-400" />}
                {callData?.callType === 'video' ? 'Video' : 'Audio'} Call
              </span>
              {callDuration > 0 && (
                <span className="flex items-center gap-1.5">
                  <FaClock className="text-emerald-400" />
                  {formatCountdown(callDuration)}
                </span>
              )}
            </div>

            {/* Buttons */}
            <div className="w-full space-y-3">
              <button
                onClick={() => setIsMinimized(false)}
                className="w-full py-3.5 bg-teal-600 hover:bg-teal-500 text-white text-base font-bold rounded-xl transition-all shadow-lg flex items-center justify-center gap-2.5 active:scale-98 hover:shadow-teal-500/25"
              >
                <FaExpand /> Return to Call
              </button>

              <button
                onClick={() => endCall()}
                className="w-full py-3 bg-red-600/80 hover:bg-red-500 text-white text-sm font-semibold rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 active:scale-98"
              >
                <FaPhone className="rotate-[135deg]" /> End Call
              </button>
            </div>
          </div>
        </div>
        {renderLeaveConfirmModal()}
        {renderCallInfoModal()}
      </div>
    );
  }

  // =============================================
  // LINK EXPIRED VIEW
  // =============================================
  if (linkExpired && !isCallActive) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-6">
        <div className="bg-slate-800 border border-red-500/20 rounded-2xl p-8 max-w-md w-full text-center shadow-2xl">
          <div className="w-16 h-16 bg-red-500/20 text-red-400 rounded-full flex items-center justify-center mx-auto mb-4">
            <FaClock className="text-3xl" />
          </div>
          <h2 className="text-2xl font-bold text-slate-100 mb-2">Link Expired</h2>
          <p className="text-slate-400 mb-6">This call link has expired. Please request a new link from the other party.</p>
          <button
            onClick={handleBackToAppointments}
            className="w-full py-3 bg-teal-600 hover:bg-teal-500 text-white font-semibold rounded-xl transition-all shadow-lg flex items-center justify-center gap-2"
          >
            <FaArrowLeft /> Return to Appointments
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-slate-950 text-white flex flex-col items-center justify-center p-3 sm:p-6 relative overflow-x-hidden overflow-y-auto">
      {/* Background ambient lighting */}
      <div className="absolute -top-40 -left-40 w-72 sm:w-96 h-72 sm:h-96 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-72 sm:w-96 h-72 sm:h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Outer Container with Top Header */}
      <div className="w-full max-w-lg flex flex-col items-center relative z-10 my-auto">
        {/* Top Header Bar */}
        <div className="w-full flex items-center justify-between mb-3 sm:mb-4 px-1 gap-2">
          <button
            onClick={handleBackToAppointments}
            className="py-2 px-3 sm:py-2.5 sm:px-4 bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700/60 rounded-xl text-slate-300 transition-all flex items-center gap-2 text-xs sm:text-sm font-medium shadow-md active:scale-95"
          >
            <FaArrowLeft /> <span>Back to Appointments</span>
          </button>
          <button
            type="button"
            onClick={() => { setInfoRoleTab('mine'); setShowCallInfoModal(true); }}
            className="py-2 px-3 sm:py-2.5 sm:px-4 bg-slate-800/90 hover:bg-slate-700/90 border border-teal-500/30 rounded-xl text-teal-300 transition-all flex items-center gap-1.5 text-xs sm:text-sm font-medium shadow-md active:scale-95"
            title="View full call guide & waiting times"
          >
            <FaInfoCircle /> <span>Call Info</span>
          </button>
        </div>

        {/* Main Room Card */}
        <div className="w-full bg-slate-900/95 border border-slate-800/80 rounded-2xl sm:rounded-3xl p-4 sm:p-8 backdrop-blur-xl shadow-2xl flex flex-col items-center text-center">
          {/* Header Badges Bar (Call Type on left, Expiry on right) */}
          <div className="w-full flex items-center justify-between gap-2 mb-4 sm:mb-6 px-1 flex-wrap">
            {/* Call Type Badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-slate-800/80 border border-slate-700/70 rounded-full text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-teal-400 shadow-sm">
              {callData?.callType === 'video' ? <FaVideo /> : <FaPhone />}
              <span>{callData?.callType === 'video' ? 'Video Call Room' : 'Audio Call Room'}</span>
            </div>

            {/* Link Expiry Countdown Badge */}
            {linkTimeLeft !== null && linkTimeLeft > 0 && (
              <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] sm:text-xs font-medium ml-auto shadow-sm ${
                linkTimeLeft <= 300
                  ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                  : linkTimeLeft <= 3600
                    ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                    : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
              }`}>
                <FaClock className="text-[9px]" />
                <span>Link expires in {formatCountdown(linkTimeLeft)}</span>
              </div>
            )}
          </div>

          {/* Appointment / Property Info */}
          {callData?.propertyName && (
            <h3 className="text-xs sm:text-sm font-medium text-slate-400 mb-1 truncate max-w-full px-2">
              Property: <span className="text-slate-200 font-semibold">{callData.propertyName}</span>
            </h3>
          )}

          <h1 className="text-lg sm:text-2xl font-bold text-slate-100 mb-4 sm:mb-6 px-2 break-words">
            {isCaller ? `Calling ${callData?.receiverName}` : `Call with ${callData?.callerName}`}
          </h1>

          {/* Local Preview Box */}
          <div className="w-full aspect-video bg-slate-950 rounded-xl sm:rounded-2xl border border-slate-800/80 overflow-hidden relative mb-4 sm:mb-6 shadow-inner flex items-center justify-center">
            {callData?.callType === 'video' && isVideoEnabled && localStream ? (
              <video
                ref={(el) => {
                  localVideoRef.current = el;
                  if (el && localStream && el.srcObject !== localStream) {
                    el.srcObject = localStream;
                    el.play().catch(() => {});
                  }
                }}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover transform -scale-x-100"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-slate-500 p-4">
                <div className="w-14 h-14 sm:w-20 sm:h-20 bg-slate-800 rounded-full flex items-center justify-center text-xl sm:text-2xl font-bold text-teal-400 border border-slate-700 mb-2 sm:mb-3 shadow-md">
                  {(isCaller ? (currentUser?.username || callData?.callerName) : (currentUser?.username || callData?.receiverName))?.[0]?.toUpperCase() || 'U'}
                </div>
                <p className="text-[11px] sm:text-xs text-slate-400">
                  {callData?.callType === 'video' ? 'Camera is off' : 'Audio Call Preview'}
                </p>
              </div>
            )}

            {/* Quick Camera Flip button (top-right of video preview when multiple cameras exist) */}
            {callData?.callType === 'video' && isVideoEnabled && localStream && availableCameras?.length > 1 && (
              <button
                type="button"
                onClick={handlePreviewCameraCycle}
                className="absolute top-2 right-2 sm:top-3 sm:right-3 bg-slate-900/85 hover:bg-slate-800 border border-slate-700/80 text-slate-200 p-2 rounded-full transition-all active:scale-90 shadow-md z-10"
                title="Switch camera"
              >
                <FaSync className={`text-xs sm:text-sm ${isSwitchingPreviewCam ? 'animate-spin' : ''}`} />
              </button>
            )}

            {/* Mic level bar overlay */}
            {localStream && (
              <div className="absolute bottom-2 left-2 sm:bottom-3 sm:left-3 bg-slate-900/85 backdrop-blur-md border border-slate-700/70 px-2.5 py-1 rounded-full text-[10px] sm:text-xs text-slate-300 flex items-center gap-1.5 shadow-sm">
                <FaMicrophone className={isMuted ? "text-red-400" : "text-teal-400"} />
                <MicLevelBar stream={localStream} barCount={5} height="16px" theme="dark" muted={isMuted} />
              </div>
            )}

            {/* Status Overlay */}
            <div className="absolute top-2 left-2 sm:top-3 sm:left-3 bg-slate-900/85 backdrop-blur-md border border-slate-700/70 px-2.5 py-1 rounded-full text-[10px] sm:text-xs text-slate-300 flex items-center gap-1.5 shadow-sm">
              <span className={`w-2 h-2 rounded-full animate-pulse ${
                isCallActive || (isCaller ? (participantJoined || participantInLobby) : callerInRoom) ? 'bg-emerald-400' : 'bg-amber-400'
              }`} />
              <span>
                {isCallActive
                  ? 'Connected'
                  : isCaller
                    ? participantJoined
                      ? `${callData?.receiverName || 'Participant'} joined — Connecting...`
                      : participantInLobby
                        ? `${callData?.receiverName || 'Participant'} is in the room`
                        : `Waiting for ${callData?.receiverName || 'participant'}...`
                    : joining || callState === 'link-joining'
                      ? `Connecting to ${callData?.callerName || 'caller'}...`
                      : callerInRoom
                        ? `${callData?.callerName || 'Caller'} is waiting in room`
                        : `Waiting for ${callData?.callerName || 'caller'} to enter room...`}
              </span>
            </div>
          </div>

          {/* Tap-outside backdrop for pre-call device menus */}
          {(showPreCallAudioMenu || showPreCallCameraMenu) && (
            <div
              className="fixed inset-0 z-40"
              onClick={() => {
                setShowPreCallAudioMenu(false);
                setShowPreCallCameraMenu(false);
              }}
            />
          )}

          {/* Media Toggle & Device Selection Controls (Pre-call) */}
          {localStream ? (
            <div className="relative z-50 flex items-center justify-center gap-3 sm:gap-4 mb-6 sm:mb-8 flex-wrap">
              {/* Mic Toggle + Audio Device Picker (Mic & Speaker) */}
              {(() => {
                const hasAudioOptions =
                  (availableMicrophones && availableMicrophones.length > 1) ||
                  (supportsSetSinkId && availableSpeakers && availableSpeakers.length > 1);
                return (
                  <div className="relative">
                    <div className={`flex items-center rounded-full border transition-all shadow-md ${
                      isMuted
                        ? 'bg-red-500/20 border-red-500/50 text-red-400'
                        : 'bg-slate-800 border-slate-700 text-slate-200'
                    }`}>
                      <button
                        type="button"
                        onClick={toggleMute}
                        className={`p-3 sm:p-4 transition-all active:scale-95 hover:bg-white/5 ${
                          hasAudioOptions ? 'rounded-l-full pr-2.5 sm:pr-3' : 'rounded-full'
                        }`}
                        title={isMuted ? 'Unmute Microphone' : 'Mute Microphone'}
                      >
                        {isMuted ? <FaMicrophoneSlash className="text-lg sm:text-xl" /> : <FaMicrophone className="text-lg sm:text-xl" />}
                      </button>

                      {hasAudioOptions && (
                        <>
                          <div className={`w-[1px] h-6 ${isMuted ? 'bg-red-500/30' : 'bg-slate-600/70'}`} />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowPreCallCameraMenu(false);
                              setShowPreCallAudioMenu(prev => !prev);
                            }}
                            className="px-2.5 sm:px-3 py-3 sm:py-4 rounded-r-full hover:bg-white/10 transition-colors"
                            title="Microphone & Speaker Options"
                            aria-label="Microphone & Speaker Options"
                          >
                            <FaChevronDown className={`text-[10px] sm:text-xs transition-transform ${showPreCallAudioMenu ? 'rotate-180' : ''}`} />
                          </button>
                        </>
                      )}
                    </div>

                    {showPreCallAudioMenu && (
                      <div className="fixed sm:absolute bottom-20 sm:bottom-full left-1/2 -translate-x-1/2 sm:mb-3 bg-slate-900/98 backdrop-blur-xl rounded-2xl shadow-2xl w-[calc(100vw-2rem)] max-w-xs sm:w-72 z-[60] border border-slate-700/90 max-h-[55vh] overflow-y-auto text-left ring-1 ring-black/40">
                        <div className="py-2">
                          {availableMicrophones && availableMicrophones.length > 0 && (
                            <>
                              <div className="px-3.5 py-2 border-b border-slate-700/60 flex items-center gap-2">
                                <FaMicrophone className="text-teal-400 text-[10px]" />
                                <p className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Microphone</p>
                              </div>
                              {availableMicrophones.map((mic) => {
                                const selected = currentMicrophoneId === mic.deviceId;
                                return (
                                  <button
                                    key={mic.deviceId}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      switchMicrophone(mic.deviceId);
                                      setShowPreCallAudioMenu(false);
                                    }}
                                    className={`w-full text-left px-3.5 py-2.5 text-xs sm:text-sm hover:bg-slate-800/90 transition-colors flex items-center gap-2.5 ${
                                      selected ? 'bg-teal-500/15 text-teal-300 font-semibold' : 'text-slate-200'
                                    }`}
                                  >
                                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${selected ? 'bg-teal-400' : 'bg-transparent border border-slate-600'}`} />
                                    <span className="truncate flex-1">{mic.label || `Microphone ${mic.deviceId.substring(0, 8)}`}</span>
                                    {selected && <FaCheck className="text-teal-400 text-[10px] flex-shrink-0" />}
                                  </button>
                                );
                              })}
                            </>
                          )}

                          {supportsSetSinkId && availableSpeakers && availableSpeakers.length > 0 && (
                            <>
                              <div className="px-3.5 py-2 border-t border-b border-slate-700/60 mt-1 flex items-center gap-2">
                                <FaPhone className="text-blue-400 text-[10px]" />
                                <p className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Speaker Output</p>
                              </div>
                              {availableSpeakers.map((speaker) => {
                                const selected = currentSpeakerId === speaker.deviceId;
                                return (
                                  <button
                                    key={speaker.deviceId}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      switchSpeaker(speaker.deviceId);
                                      setShowPreCallAudioMenu(false);
                                    }}
                                    className={`w-full text-left px-3.5 py-2.5 text-xs sm:text-sm hover:bg-slate-800/90 transition-colors flex items-center gap-2.5 ${
                                      selected ? 'bg-blue-500/15 text-blue-300 font-semibold' : 'text-slate-200'
                                    }`}
                                  >
                                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${selected ? 'bg-blue-400' : 'bg-transparent border border-slate-600'}`} />
                                    <span className="truncate flex-1">{speaker.label || `Speaker ${speaker.deviceId.substring(0, 8)}`}</span>
                                    {selected && <FaCheck className="text-blue-400 text-[10px] flex-shrink-0" />}
                                  </button>
                                );
                              })}
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Camera Toggle + Camera Device Picker (Video calls only) */}
              {callData?.callType === 'video' && (() => {
                const hasCameraOptions = availableCameras && availableCameras.length > 1;
                return (
                  <div className="relative">
                    <div className={`flex items-center rounded-full border transition-all shadow-md ${
                      !isVideoEnabled
                        ? 'bg-red-500/20 border-red-500/50 text-red-400'
                        : 'bg-slate-800 border-slate-700 text-slate-200'
                    }`}>
                      <button
                        type="button"
                        onClick={toggleVideo}
                        className={`p-3 sm:p-4 transition-all active:scale-95 hover:bg-white/5 ${
                          hasCameraOptions ? 'rounded-l-full pr-2.5 sm:pr-3' : 'rounded-full'
                        }`}
                        title={!isVideoEnabled ? 'Turn On Camera' : 'Turn Off Camera'}
                      >
                        {!isVideoEnabled ? <FaVideoSlash className="text-lg sm:text-xl" /> : <FaVideo className="text-lg sm:text-xl" />}
                      </button>

                      {hasCameraOptions && (
                        <>
                          <div className={`w-[1px] h-6 ${!isVideoEnabled ? 'bg-red-500/30' : 'bg-slate-600/70'}`} />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowPreCallAudioMenu(false);
                              setShowPreCallCameraMenu(prev => !prev);
                            }}
                            className="px-2.5 sm:px-3 py-3 sm:py-4 rounded-r-full hover:bg-white/10 transition-colors"
                            title="Camera Options"
                            aria-label="Camera Options"
                          >
                            <FaChevronDown className={`text-[10px] sm:text-xs transition-transform ${showPreCallCameraMenu ? 'rotate-180' : ''}`} />
                          </button>
                        </>
                      )}
                    </div>

                    {showPreCallCameraMenu && (
                      <div className="fixed sm:absolute bottom-20 sm:bottom-full left-1/2 -translate-x-1/2 sm:mb-3 bg-slate-900/98 backdrop-blur-xl rounded-2xl shadow-2xl w-[calc(100vw-2rem)] max-w-xs sm:w-72 z-[60] border border-slate-700/90 max-h-[50vh] overflow-y-auto text-left ring-1 ring-black/40">
                        <div className="py-2">
                          <div className="px-3.5 py-2 border-b border-slate-700/60 flex items-center gap-2">
                            <FaVideo className="text-teal-400 text-[10px]" />
                            <p className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Camera</p>
                          </div>
                          {availableCameras.map((cam, idx) => {
                            const selected = currentCameraId === cam.deviceId;
                            return (
                              <button
                                key={cam.deviceId || idx}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  switchCamera(cam.deviceId, 'video');
                                  setShowPreCallCameraMenu(false);
                                }}
                                className={`w-full text-left px-3.5 py-2.5 text-xs sm:text-sm hover:bg-slate-800/90 transition-colors flex items-center gap-2.5 ${
                                  selected ? 'bg-teal-500/15 text-teal-300 font-semibold' : 'text-slate-200'
                                }`}
                              >
                                <span className={`w-2 h-2 rounded-full flex-shrink-0 ${selected ? 'bg-teal-400' : 'bg-transparent border border-slate-600'}`} />
                                <span className="truncate flex-1">{cam.label || `Camera ${idx + 1}`}</span>
                                {selected && <FaCheck className="text-teal-400 text-[10px] flex-shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          ) : !error && callData ? (
            <div className="flex justify-center mb-6 sm:mb-8">
              <button
                onClick={checkAndRetryMedia}
                className="px-4 py-2 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-95 shadow-md"
              >
                <FaExclamationTriangle className="text-amber-400" />
                <span>Media permission required — click to enable/grant</span>
              </button>
            </div>
          ) : null}

          {/* Action Buttons */}
          {isCaller ? (
            <div className="w-full space-y-3">
              <div className={`flex items-center justify-center gap-2 py-2.5 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-medium transition-all ${
                isCallActive || participantJoined || participantInLobby
                  ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20'
                  : 'text-amber-400 bg-amber-500/10 border border-amber-500/20'
              }`}>
                {isCallActive ? (
                  <>
                    <FaCheckCircle className="text-emerald-400 flex-shrink-0" />
                    <span>Connected! Call is active.</span>
                  </>
                ) : participantJoined ? (
                  <>
                    <FaCheckCircle className="text-emerald-400 flex-shrink-0 animate-bounce" />
                    <span>{callData?.receiverName || 'Participant'} has joined! Establishing connection...</span>
                  </>
                ) : participantInLobby ? (
                  <>
                    <FaCheckCircle className="text-emerald-400 flex-shrink-0 animate-pulse" />
                    <span>{callData?.receiverName || 'Participant'} is in the waiting room — ready to join!</span>
                  </>
                ) : (
                  <>
                    <FaClock className="animate-spin flex-shrink-0" />
                    <span>Share the link or wait in chat for them to join</span>
                  </>
                )}
              </div>

              <button
                onClick={handleCopyInviteLink}
                className="w-full py-2.5 px-4 bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700/80 text-slate-200 text-xs sm:text-sm font-medium rounded-xl transition-all flex items-center justify-center gap-2 active:scale-98"
              >
                {linkCopied ? <FaCheck className="text-emerald-400" /> : <FaCopy className="text-teal-400" />}
                <span>{linkCopied ? 'Invite Link Copied!' : 'Copy Call Invite Link'}</span>
              </button>

              <button
                onClick={handleBackToAppointments}
                className="w-full py-3 sm:py-3.5 bg-red-600 hover:bg-red-500 text-white text-sm sm:text-base font-semibold rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 active:scale-98"
              >
                <FaSignOutAlt /> Leave Call
              </button>
            </div>
          ) : (
            <div className="w-full space-y-3">
              {!callerInRoom && !isCallActive && (
                <div className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-medium text-amber-400 bg-amber-500/10 border border-amber-500/20 mb-2">
                  <FaClock className="animate-spin flex-shrink-0" />
                  <span>Waiting for {callData?.callerName || 'host'} to enter the room...</span>
                </div>
              )}

              <button
                onClick={handleJoinCall}
                disabled={joining || callState === 'link-joining' || isCallActive || !callerInRoom || linkExpired}
                className={`w-full py-3.5 sm:py-4 font-bold rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 sm:gap-3 text-base sm:text-lg active:scale-98 ${
                  !callerInRoom && !isCallActive || linkExpired
                    ? 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed shadow-none'
                    : 'bg-teal-600 hover:bg-teal-500 disabled:opacity-70 text-white hover:shadow-teal-500/25'
                }`}
              >
                {joining || callState === 'link-joining' ? (
                  <>
                    <UrbanSetuSpinner size="sm" isBright /> Joining...
                  </>
                ) : linkExpired ? (
                  <>
                    <FaBan className="text-red-400" /> Link Expired
                  </>
                ) : !callerInRoom && !isCallActive ? (
                  <>
                    <FaClock className="animate-spin text-amber-400" /> Waiting for Host to Enter...
                  </>
                ) : (
                  <>
                    {callData?.callType === 'video' ? <FaVideo /> : <FaPhone />} Join Call Now
                  </>
                )}
              </button>
            </div>
          )}

          {/* Compact Role-Aware Call Guide & Wait Info */}
          <div className="w-full mt-4 sm:mt-5 pt-4 border-t border-slate-800/80 text-left">
            <button
              type="button"
              onClick={() => setShowInlineCallInfo((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-950/60 hover:bg-slate-950/90 border border-slate-800 rounded-xl text-xs transition-all"
            >
              <span className="flex items-center gap-2 min-w-0 text-slate-300 font-medium">
                <FaInfoCircle className="text-teal-400 flex-shrink-0" />
                <span className="truncate">
                  {isCaller ? 'Host Guide' : 'Joiner Guide'}
                  {roomWaitSeconds > 0 ? ` • Waiting ${formatCountdown(roomWaitSeconds)}` : ''}
                  {linkTimeLeft !== null && linkTimeLeft > 0 ? ` • Link valid ${formatCountdown(linkTimeLeft)}` : ''}
                </span>
              </span>
              {showInlineCallInfo ? (
                <FaChevronUp className="text-slate-400 text-[10px] flex-shrink-0" />
              ) : (
                <FaChevronDown className="text-slate-400 text-[10px] flex-shrink-0" />
              )}
            </button>

            {showInlineCallInfo && (
              <div className="mt-2.5 px-3.5 py-3 bg-slate-950/60 border border-slate-800/90 rounded-xl space-y-2.5 text-[11px] sm:text-xs text-slate-300 leading-relaxed">
                {scheduledLabel && (
                  <p className="text-slate-400">
                    Scheduled: <span className="text-slate-100 font-semibold">{scheduledLabel}</span>
                  </p>
                )}

                {isCaller ? (
                  <ul className="space-y-1 list-disc list-inside text-slate-300/95">
                    <li>Keep this tab open so <strong>{callData?.receiverName || 'the participant'}</strong> can click <em>Join Call Now</em>.</li>
                    <li>No auto-kick timer — link stays active for <strong>24h</strong> (expires {formatDateTime(callData?.expiresAt)}).</li>
                    <li>If they haven&apos;t joined after <strong>5–10 min</strong>, ping them in Appointment Chat or re-share the link.</li>
                    <li>Leaving pauses waiting but keeps the link reusable before expiry (1 active tab/device only).</li>
                  </ul>
                ) : (
                  <ul className="space-y-1 list-disc list-inside text-slate-300/95">
                    <li>No need to refresh — <em>Join Call Now</em> unlocks live once <strong>{callData?.callerName || 'the host'}</strong> enters.</li>
                    <li>No auto-kick timer — link stays valid for <strong>24h</strong> (expires {formatDateTime(callData?.expiresAt)}).</li>
                    <li>If the host hasn&apos;t entered after <strong>5–10 min</strong>, message them in Appointment Chat.</li>
                    <li>One active tab/device at a time; private peer-to-peer WebRTC call for the 2 appointment parties only.</li>
                  </ul>
                )}

                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80 flex-wrap">
                  <a
                    href={appointmentChatUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-teal-400 hover:text-teal-300 font-semibold"
                  >
                    <FaComments className="text-[11px]" /> Open Chat (New Tab)
                  </a>
                  <button
                    type="button"
                    onClick={() => { setInfoRoleTab('mine'); setShowCallInfoModal(true); }}
                    className="text-slate-300 hover:text-white underline underline-offset-2 font-medium"
                  >
                    Full Call Guide
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Permission Modal */}
      <MediaPermissionModal
        isOpen={showPermissionModal}
        onClose={() => setShowPermissionModal(false)}
        permissionType={permissionType}
        actionText="join call"
      />

      {/* Leave / End Confirmation Modal */}
      {renderLeaveConfirmModal()}

      {/* Full Call Info & Guide Modal */}
      {renderCallInfoModal()}
    </div>
  );
}
