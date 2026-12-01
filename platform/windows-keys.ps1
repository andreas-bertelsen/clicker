$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

public static class ClickerKeyboard
{
    [StructLayout(LayoutKind.Sequential)]
    struct MouseInput
    {
        public int X;
        public int Y;
        public uint Data;
        public uint Flags;
        public uint Time;
        public UIntPtr ExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct KeyboardInput
    {
        public ushort VirtualKey;
        public ushort ScanCode;
        public uint Flags;
        public uint Time;
        public UIntPtr ExtraInfo;
    }

    [StructLayout(LayoutKind.Explicit)]
    struct InputData
    {
        [FieldOffset(0)] public MouseInput Mouse;
        [FieldOffset(0)] public KeyboardInput Keyboard;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct Input
    {
        public uint Type;
        public InputData Data;
    }

    [DllImport("user32.dll", SetLastError = true)]
    static extern uint SendInput(uint count, Input[] inputs, int size);

    [DllImport("user32.dll")]
    static extern short GetAsyncKeyState(int key);

    public static bool HasModifiers()
    {
        const int Shift = 0x10;
        const int Control = 0x11;
        const int Alt = 0x12;
        const int LeftWindows = 0x5B;
        const int RightWindows = 0x5C;

        return GetAsyncKeyState(Shift) < 0 || GetAsyncKeyState(Control) < 0 ||
            GetAsyncKeyState(Alt) < 0 || GetAsyncKeyState(LeftWindows) < 0 ||
            GetAsyncKeyState(RightWindows) < 0;
    }

    public static bool Press(ushort key)
    {
        const uint Keyboard = 1;
        const uint ExtendedKey = 1;
        const uint KeyUp = 2;

        Input down = new Input { Type = Keyboard };
        down.Data.Keyboard.VirtualKey = key;
        down.Data.Keyboard.Flags = ExtendedKey;
        Input up = down;
        up.Data.Keyboard.Flags |= KeyUp;

        int size = Marshal.SizeOf(typeof(Input));
        uint sent = SendInput(2, new Input[] { down, up }, size);
        if (sent == 1) SendInput(1, new Input[] { up }, size);
        return sent == 2;
    }
}
'@

while ($null -ne ($line = [Console]::ReadLine())) {
    $code = 0
    if (-not [int]::TryParse($line, [ref]$code) -or $code -notin @(33, 34, 37, 39)) {
        [Console]::WriteLine('blocked')
    } elseif ([ClickerKeyboard]::HasModifiers()) {
        [Console]::WriteLine('modifiers')
    } elseif ([ClickerKeyboard]::Press([uint16]$code)) {
        [Console]::WriteLine('ok')
    } else {
        [Console]::WriteLine('blocked')
    }
}
