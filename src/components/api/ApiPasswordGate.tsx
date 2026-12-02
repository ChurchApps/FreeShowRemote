import { Eye, EyeSlash, LockKey } from 'phosphor-react-native'
import React, { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, Switch, Text, TextInput, View } from 'react-native'
import { tokens } from '../../theme/tokens'
import PillButton from '../PillButton'

interface ApiPasswordGateProps {
  /** A password was already tried and refused. */
  rejected: boolean
  computerName?: string | null
  onSubmit: (password: string, remember: boolean) => void
  onBack: () => void
}

/** Asked for when FreeShow's API is protected: one field, one button, remembered on this device by default. */
const ApiPasswordGate: React.FC<ApiPasswordGateProps> = ({ rejected, computerName, onSubmit, onBack }) => {
  const [value, setValue] = useState('')
  const [visible, setVisible] = useState(false)
  const [remember, setRemember] = useState(true)
  const ready = value.length > 0
  const submit = () => ready && onSubmit(value, remember)

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 24 }}>
      <View style={{ alignItems: 'center', gap: 12 }}>
        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: tokens.color.surface2, alignItems: 'center', justifyContent: 'center' }}>
          <LockKey size={32} color={tokens.color.inkDim} weight="duotone" />
        </View>
        <Text style={{ fontSize: 20, fontWeight: '700', color: tokens.color.ink, textAlign: 'center' }}>API password needed</Text>
        <Text style={{ fontSize: 15, color: tokens.color.inkDim, textAlign: 'center' }}>
          {computerName ? `${computerName} protects its API.` : 'This computer protects its API.'} Enter the password set in FreeShow.
        </Text>
      </View>

      <View
        style={{
          marginTop: 24,
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 56,
          paddingLeft: 20,
          paddingRight: 8,
          borderRadius: tokens.radius.pill,
          backgroundColor: tokens.color.surface,
          borderWidth: rejected ? 1 : 0,
          borderColor: tokens.color.danger,
        }}
      >
        <TextInput
          style={{ flex: 1, height: 52, fontSize: 17, fontWeight: '600', color: tokens.color.ink }}
          value={value}
          onChangeText={setValue}
          placeholder="Password"
          placeholderTextColor={tokens.color.inkFaint}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          returnKeyType="go"
          onSubmitEditing={submit}
          accessibilityLabel="API password"
        />
        <Pressable
          onPress={() => setVisible(v => !v)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Hide password' : 'Show password'}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          {visible ? <EyeSlash size={22} color={tokens.color.inkDim} weight="bold" /> : <Eye size={22} color={tokens.color.inkDim} weight="bold" />}
        </Pressable>
      </View>
      {/* Always occupies a line so the error appearing never moves anything. */}
      <Text style={{ minHeight: 20, marginTop: 8, marginHorizontal: 12, fontSize: 14, color: tokens.color.danger }}>
        {rejected ? "That password didn't work. Check it and try again." : ' '}
      </Text>

      <Pressable
        onPress={() => setRemember(r => !r)}
        accessibilityRole="switch"
        accessibilityState={{ checked: remember }}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, marginBottom: 20, paddingHorizontal: 12 }}
      >
        <Text style={{ fontSize: 15, fontWeight: '600', color: tokens.color.ink }}>Remember on this device</Text>
        <Switch value={remember} onValueChange={setRemember} trackColor={{ false: tokens.color.surface2, true: tokens.color.accent }} thumbColor="#ffffff" />
      </Pressable>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <PillButton label="Back" onPress={onBack} />
        </View>
        <View style={{ flex: 1.4 }}>
          <PillButton label="Unlock" onPress={submit} kind="primary" disabled={!ready} />
        </View>
      </View>
    </KeyboardAvoidingView>
  )
}

export default ApiPasswordGate
