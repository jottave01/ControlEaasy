import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

import { formatCurrencyBRL } from '@/utils/format';

export interface BalanceWidgetData {
  monthLabel: string;
  balance: number;
  income: number;
  expense: number;
  hasPremiumAccess: boolean;
}

export function ControlEasyBalanceWidget({
  monthLabel,
  balance,
  income,
  expense,
  hasPremiumAccess,
}: BalanceWidgetData) {
  if (!hasPremiumAccess) {
    return (
      <FlexWidget
        clickAction="OPEN_APP"
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundGradient: {
            from: '#065F46',
            to: '#022C22',
            orientation: 'TL_BR',
          },
          borderRadius: 24,
          padding: 16,
          justifyContent: 'center',
          alignItems: 'center',
          borderWidth: 1,
          borderColor: 'rgba(253, 230, 138, 0.35)',
        }}>
        <TextWidget
          text="ControlEasy • Plano Premium"
          style={{
            fontSize: 12,
            fontWeight: 'bold',
            color: '#FDE68A',
            marginBottom: 4,
          }}
        />
        <TextWidget
          text="Toque para ativar o Widget de Saldo na tela inicial"
          style={{
            fontSize: 13,
            color: '#FFFFFF',
            textAlign: 'center',
          }}
        />
      </FlexWidget>
    );
  }

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundGradient: {
          from: '#10B981',
          to: '#064E3B',
          orientation: 'TL_BR',
        },
        borderRadius: 24,
        padding: 16,
        justifyContent: 'space-between',
        borderWidth: 1,
        borderColor: 'rgba(167, 243, 208, 0.32)',
      }}>
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
        <TextWidget
          text={`Saldo de ${monthLabel}`}
          style={{
            fontSize: 12,
            fontWeight: '600',
            color: '#ECFDF5',
          }}
        />
        <TextWidget
          text="ControlEasy"
          style={{
            fontSize: 11,
            fontWeight: 'bold',
            color: '#A7F3D0',
          }}
        />
      </FlexWidget>

      <TextWidget
        text={formatCurrencyBRL(balance)}
        maxLines={1}
        style={{
          fontSize: 26,
          fontWeight: 'bold',
          color: '#FFFFFF',
          marginVertical: 4,
          adjustsFontSizeToFit: true,
        }}
      />

      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          flexGap: 10,
        }}>
        <FlexWidget
          style={{
            flex: 1,
            backgroundColor: 'rgba(255, 255, 255, 0.14)',
            borderRadius: 14,
            borderWidth: 1,
            borderColor: 'rgba(255, 255, 255, 0.22)',
            paddingVertical: 8,
            paddingHorizontal: 10,
          }}>
          <TextWidget
            text="↗ ENTRADAS"
            style={{
              fontSize: 10,
              fontWeight: 'bold',
              color: '#D1FAE5',
              marginBottom: 2,
            }}
          />
          <TextWidget
            text={formatCurrencyBRL(income)}
            maxLines={1}
            style={{
              fontSize: 13,
              fontWeight: 'bold',
              color: '#FFFFFF',
            }}
          />
        </FlexWidget>

        <FlexWidget
          style={{
            flex: 1,
            backgroundColor: 'rgba(255, 255, 255, 0.14)',
            borderRadius: 14,
            borderWidth: 1,
            borderColor: 'rgba(255, 255, 255, 0.22)',
            paddingVertical: 8,
            paddingHorizontal: 10,
          }}>
          <TextWidget
            text="↘ SAÍDAS"
            style={{
              fontSize: 10,
              fontWeight: 'bold',
              color: '#FECDD3',
              marginBottom: 2,
            }}
          />
          <TextWidget
            text={formatCurrencyBRL(expense)}
            maxLines={1}
            style={{
              fontSize: 13,
              fontWeight: 'bold',
              color: '#FFFFFF',
            }}
          />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
