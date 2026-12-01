import React from 'react'
import { Animated, View, Text, TextInput, Switch, Platform } from 'react-native'
import { tokens } from '../../theme/tokens'
import { ApiCommandDef, CommandParam } from '../../services/api/apiSchema'
import { useShake } from './useShake'

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput)

interface Props {
  command: ApiCommandDef
  values: Record<string, any>
  onChange: (key: string, value: any) => void
  /** Keys that failed validation; increment `shakeToken` to shake them once. */
  invalidKeys?: string[]
  shakeToken?: number
}

const inputStyle = { backgroundColor: tokens.color.surface, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, fontSize: 16, color: tokens.color.ink }

const Field: React.FC<{ name: string; schema: CommandParam; value: any; onChange: (v: any) => void; invalid?: boolean; shakeToken?: number }> = ({ name, schema, value, onChange, invalid = false, shakeToken = 0 }) => {
  const shake = useShake(invalid ? shakeToken : 0)
  const fieldStyle = [inputStyle, invalid && { borderWidth: 1, borderColor: tokens.color.danger }, shake]
  const label = `${name}${schema.required ? ' *' : ''}`
  if (schema.type === 'boolean') {
    return (
      <View style={{ marginBottom: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ color: tokens.color.ink, fontSize: 15, fontWeight: 'bold', flex: 1, paddingRight: 12 }}>{label}</Text>
        <Switch trackColor={{ true: tokens.color.accent }} style={Platform.select({ ios: { width: 51, height: 31 } })} value={!!value} onValueChange={onChange} />
      </View>
    )
  }
  if (schema.type === 'enum' && schema.enum) {
    // Simple text input that suggests enum; could be improved with a Picker
    return (
      <View style={{ marginBottom: 16 }}>
        <Text style={{ color: tokens.color.ink, fontSize: 15, fontWeight: 'bold', marginBottom: 6 }}>{label} ({schema.enum.join(', ')})</Text>
        <AnimatedTextInput
          value={value ?? ''}
          onChangeText={onChange}
          placeholder="Select value"
          placeholderTextColor={tokens.color.inkFaint}
          style={fieldStyle as any}
        />
      </View>
    )
  }
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={{ color: tokens.color.ink, fontSize: 15, fontWeight: 'bold', marginBottom: 6 }}>{label}</Text>
      <AnimatedTextInput
        value={value != null ? String(value) : ''}
        onChangeText={(t) => {
          if (schema.type === 'number') {
            const num = Number(t)
            onChange(Number.isNaN(num) ? undefined : num)
          } else {
            onChange(t)
          }
        }}
        placeholder={schema.type === 'number' ? 'Enter number' : 'Enter value'}
        placeholderTextColor={tokens.color.inkFaint}
        keyboardType={schema.type === 'number' ? 'numeric' : 'default'}
        style={fieldStyle as any}
        multiline={schema.type === 'any'}
      />
    </View>
  )
}

const CommandForm: React.FC<Props> = ({ command, values, onChange, invalidKeys = [], shakeToken = 0 }) => {
  const params = command.params || {}
  return (
    <View>
      {Object.entries(params).map(([key, schema]) => (
        <Field key={key} name={key} schema={schema} value={values[key]} onChange={(v) => onChange(key, v)} invalid={invalidKeys.includes(key)} shakeToken={shakeToken} />
      ))}
    </View>
  )
}

export default CommandForm


