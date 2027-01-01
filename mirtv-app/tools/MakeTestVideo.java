import android.media.Image;
import android.media.MediaCodec;
import android.media.MediaCodecInfo;
import android.media.MediaFormat;
import android.media.MediaMuxer;

import java.nio.ByteBuffer;

/**
 * Oynatıcıyı denemek için 10 saniyelik renk bantlı video üretir.
 * Telefonda app_process ile çalışır; argüman: çıkış dosyası.
 */
public class MakeTestVideo {
    private static final int W = 1280, H = 720, FPS = 30, FRAMES = 300;
    // Soluk renkler, doygunluk farkı belli olsun diye; altta tam siyah ve beyaz.
    private static final int[] BARS = {0xA86464, 0xA89464, 0x6E9A68, 0x5E9496, 0x66709E, 0x946896};

    public static void main(String[] args) throws Exception {
        MediaFormat format = MediaFormat.createVideoFormat("video/avc", W, H);
        format.setInteger(MediaFormat.KEY_COLOR_FORMAT,
                MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible);
        format.setInteger(MediaFormat.KEY_BIT_RATE, 6_000_000);
        format.setInteger(MediaFormat.KEY_FRAME_RATE, FPS);
        format.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1);
        format.setInteger(MediaFormat.KEY_COLOR_STANDARD, MediaFormat.COLOR_STANDARD_BT709);
        format.setInteger(MediaFormat.KEY_COLOR_RANGE, MediaFormat.COLOR_RANGE_LIMITED);

        MediaCodec codec = MediaCodec.createEncoderByType("video/avc");
        codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
        codec.start();
        MediaMuxer muxer = new MediaMuxer(args[0], MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
        MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
        int track = -1, sent = 0;
        boolean done = false;
        while (!done) {
            if (sent <= FRAMES) {
                int in = codec.dequeueInputBuffer(10_000);
                if (in >= 0) {
                    long pts = sent * 1_000_000L / FPS;
                    if (sent == FRAMES) {
                        codec.queueInputBuffer(in, 0, 0, pts, MediaCodec.BUFFER_FLAG_END_OF_STREAM);
                    } else {
                        draw(codec.getInputImage(in), sent);
                        codec.queueInputBuffer(in, 0, W * H * 3 / 2, pts, 0);
                    }
                    sent++;
                }
            }
            int out = codec.dequeueOutputBuffer(info, 10_000);
            if (out == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                track = muxer.addTrack(codec.getOutputFormat());
                muxer.start();
            } else if (out >= 0) {
                ByteBuffer data = codec.getOutputBuffer(out);
                if (info.size > 0 && (info.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0) {
                    muxer.writeSampleData(track, data, info);
                }
                done = (info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0;
                codec.releaseOutputBuffer(out, false);
            }
        }
        codec.stop();
        codec.release();
        muxer.stop();
        muxer.release();
        System.out.println("yazildi: " + args[0]);
    }

    private static int color(int x, int y, int frame) {
        if (y >= H * 3 / 4) return x < W / 2 ? 0x000000 : 0xFFFFFF;
        if (y >= H * 2 / 3 && Math.abs(x - frame * W / FRAMES) < 24) return 0xE0E0E0;
        return BARS[x * BARS.length / W];
    }

    private static void draw(Image image, int frame) {
        Image.Plane[] planes = image.getPlanes();
        for (int y = 0; y < H; y++) {
            for (int x = 0; x < W; x++) {
                int c = color(x, y, frame);
                double r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
                double luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
                planes[0].getBuffer().put(y * planes[0].getRowStride() + x * planes[0].getPixelStride(),
                        (byte) Math.round(16 + luma * 219 / 255));
                if ((x & 1) == 0 && (y & 1) == 0) {
                    byte u = (byte) Math.round(128 + (b - luma) / 1.8556 * 224 / 255);
                    byte v = (byte) Math.round(128 + (r - luma) / 1.5748 * 224 / 255);
                    planes[1].getBuffer().put(y / 2 * planes[1].getRowStride()
                            + x / 2 * planes[1].getPixelStride(), u);
                    planes[2].getBuffer().put(y / 2 * planes[2].getRowStride()
                            + x / 2 * planes[2].getPixelStride(), v);
                }
            }
        }
    }
}
