export interface Recording {
  stop(): Promise<Blob>;
}

export async function startRecording(): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const release = () => stream.getTracks().forEach((t) => t.stop());
  try {
    const recorder = new MediaRecorder(stream);
    const parts: Blob[] = [];
    recorder.ondataavailable = (e) => parts.push(e.data);
    // the system can end a recording by itself, so listen from the start
    const ended = new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        release();
        resolve(new Blob(parts, { type: recorder.mimeType }));
      };
    });
    recorder.start();
    return {
      stop: () => {
        if (recorder.state !== 'inactive') recorder.stop();
        return ended;
      },
    };
  } catch (e) {
    release();
    throw e;
  }
}
