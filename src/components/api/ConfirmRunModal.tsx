import React from 'react'
import { Modal, View, Text } from 'react-native'
import { tokens } from '../../theme/tokens'
import PillButton from '../PillButton'

interface Props {
  visible: boolean
  title?: string
  message?: string
  onCancel: () => void
  onConfirm: () => void
}

const ConfirmRunModal: React.FC<Props> = ({ visible, title = 'Run Command', message = 'Are you sure you want to run this command?', onCancel, onConfirm }) => (
  <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
      <View style={{ width: '100%', maxWidth: 420, backgroundColor: tokens.color.surface, borderRadius: tokens.radius.panel, padding: 24 }}>
        <Text style={{ color: tokens.color.ink, fontWeight: 'bold', fontSize: 20 }}>{title}</Text>
        <Text style={{ color: tokens.color.inkDim, fontSize: 15, lineHeight: 21, marginTop: 8 }}>{message}</Text>

        <View style={{ flexDirection: 'row', marginTop: 24, gap: 12 }}>
          <PillButton row label="Cancel" onPress={onCancel} />
          <PillButton row label="Run" kind="primary" onPress={onConfirm} />
        </View>
      </View>
    </View>
  </Modal>
)

export default ConfirmRunModal
