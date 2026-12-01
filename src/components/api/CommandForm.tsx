import React from 'react'
import { View, Text, TextInput, Switch, Platform } from 'react-native'
import { tokens } from '../../theme/tokens'
import { ApiCommandDef, CommandParam } from '../../services/api/apiSchema'

interface Props {
  command: ApiCommandDef
  values: Record<string, any>
  onChange: (key: string, value: any) => void
  /** Keys that failed validation. */
  invalidKeys?: string[]
}

const inputStyle = { backgroundColor: tokens.color.surface, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, fontSize: 16, color: tokens.color.ink }

const Field: React.FC<{ name: string; schema: CommandParam; value: any; onChange: (v: any) => void; invalid?: boolean }> = ({ name, schema, value, onChange, invalid = false }) => {
  const fieldStyle = [inputStyle, invalid && { borderWidth: 1, borderColor: tokens.color.danger }]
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
        <TextInput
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
      <TextInput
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

const CommandForm: React.FC<Props> = ({ command, values, onChange, invalidKeys = [] }) => {
  const params = command.params || {}
  return (
    <View>
      {Object.entries(params).map(([key, schema]) => (
        <Field key={key} name={key} schema={schema} value={values[key]} onChange={(v) => onChange(key, v)} invalid={invalidKeys.includes(key)} />
      ))}
    </View>
  )
}

export default CommandForm


